/**
 * Pure invoice calculation. Money is integer cents everywhere.
 * Reproducible from the ledger (payable meetings) and the client's versioned billing rules.
 */

export type BillingModel = "per_held" | "per_qualified" | "retainer" | "hybrid";

export type BillingRule = {
  model: BillingModel;
  price_per_meeting_cents: number | null;
  retainer_cents: number | null;
  monthly_cap_cents: number | null;
  currency: string;
  effective_from: string; // YYYY-MM-DD
};

export type BillableMeeting = {
  id: string;
  scheduled_for: string; // ISO
  state: string;
  billing_status: string;
  amount_cents: number | null; // locked when the meeting became payable
  lead_name: string | null;
  company: string | null;
};

export type InvoiceLine = {
  kind: "meeting" | "retainer" | "custom" | "cap_adjustment";
  meeting_id?: string;
  description: string;
  quantity: number;
  unit_cents: number;
  amount_cents: number;
};

export type Period = { start: string; end: string }; // inclusive dates, YYYY-MM-DD

export type InvoiceCalc = {
  currency: string;
  lines: InvoiceLine[];
  subtotal_cents: number;
  meetingCount: number;
  warnings: string[];
};

/** The rule version in effect on a date (latest effective_from on or before it). */
export function ruleOn(rules: BillingRule[], date: string): BillingRule | null {
  let best: BillingRule | null = null;
  for (const r of rules)
    if (r.effective_from <= date && (!best || r.effective_from > best.effective_from)) best = r;
  return best;
}

export function monthPeriod(month: string): Period {
  const [y, m] = month.split("-").map(Number) as [number, number];
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return { start: `${month}-01`, end: `${month}-${String(last).padStart(2, "0")}` };
}

const fmtDate = (iso: string) =>
  new Intl.DateTimeFormat("en", { month: "short", day: "numeric", timeZone: "UTC" }).format(
    new Date(iso),
  );

export function calculateInvoice(
  meetings: BillableMeeting[],
  rules: BillingRule[],
  period: Period,
  opts: {
    excludeIds?: Iterable<string>;
    customLines?: { description: string; amount_cents: number }[];
  } = {},
): InvoiceCalc {
  const warnings: string[] = [];
  const rule = ruleOn(rules, period.end) ?? ruleOn(rules, period.start);
  if (!rule)
    return {
      currency: "USD",
      lines: [],
      subtotal_cents: 0,
      meetingCount: 0,
      warnings: ["No billing rule set for this client."],
    };

  const excluded = new Set(opts.excludeIds ?? []);
  const lines: InvoiceLine[] = [];

  // Retainer: the version in effect at the start of the period (a mid-month change applies next month).
  const retainerRule = ruleOn(rules, period.start) ?? rule;
  if (
    (retainerRule.model === "retainer" || retainerRule.model === "hybrid") &&
    (retainerRule.retainer_cents ?? 0) > 0
  ) {
    lines.push({
      kind: "retainer",
      description: "Monthly retainer",
      quantity: 1,
      unit_cents: retainerRule.retainer_cents!,
      amount_cents: retainerRule.retainer_cents!,
    });
  }

  // Meetings: only payable ones inside the period. Disputed / pending are never billed.
  const inPeriod = meetings
    .filter((m) => {
      const d = m.scheduled_for.slice(0, 10);
      return d >= period.start && d <= period.end;
    })
    .sort((a, b) => a.scheduled_for.localeCompare(b.scheduled_for));
  let meetingTotal = 0;
  let meetingCount = 0;
  for (const m of inPeriod) {
    if (m.billing_status !== "payable" || excluded.has(m.id)) continue;
    const r = ruleOn(rules, m.scheduled_for.slice(0, 10)) ?? rule;
    if (r.model === "retainer") continue;
    const unit = m.amount_cents ?? r.price_per_meeting_cents ?? 0;
    if (unit <= 0) {
      warnings.push(`Meeting on ${fmtDate(m.scheduled_for)} has no price; check the billing rule.`);
      continue;
    }
    const who = [m.lead_name, m.company].filter(Boolean).join(", ") || "Meeting";
    lines.push({
      kind: "meeting",
      meeting_id: m.id,
      description: `${who} — ${fmtDate(m.scheduled_for)}`,
      quantity: 1,
      unit_cents: unit,
      amount_cents: unit,
    });
    meetingTotal += unit;
    meetingCount++;
  }

  // Monthly cap applies to meeting charges (not the retainer).
  if (
    rule.monthly_cap_cents != null &&
    rule.monthly_cap_cents >= 0 &&
    meetingTotal > rule.monthly_cap_cents
  ) {
    const over = meetingTotal - rule.monthly_cap_cents;
    lines.push({
      kind: "cap_adjustment",
      description: "Monthly cap adjustment",
      quantity: 1,
      unit_cents: -over,
      amount_cents: -over,
    });
  }

  for (const c of opts.customLines ?? []) {
    const amount = Math.round(c.amount_cents);
    if (!c.description.trim() || !Number.isFinite(amount) || amount === 0) continue;
    lines.push({
      kind: "custom",
      description: c.description.trim().slice(0, 200),
      quantity: 1,
      unit_cents: amount,
      amount_cents: amount,
    });
  }

  const currencies = new Set(
    rules.filter((r) => r.effective_from <= period.end).map((r) => r.currency),
  );
  if (currencies.size > 1)
    warnings.push(
      "The billing currency changed during this period; amounts use " + rule.currency + ".",
    );

  return {
    currency: rule.currency,
    lines,
    subtotal_cents: lines.reduce((s, l) => s + l.amount_cents, 0),
    meetingCount,
    warnings,
  };
}

export function invoiceCsv(inv: {
  number: string;
  currency: string;
  lines: (InvoiceLine & { date?: string | null })[];
}) {
  const esc = (v: string | number) => {
    const s = String(v);
    // Quote, and neutralise spreadsheet formula injection.
    const safe = /^[=+\-@\t\r]/.test(s) && typeof v === "string" ? `'${s}` : s;
    return /[",\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
  };
  const rows = [
    ["Invoice", "Type", "Description", "Meeting date", "Quantity", "Unit", "Amount", "Currency"],
  ];
  for (const l of inv.lines)
    rows.push([
      inv.number,
      l.kind,
      l.description,
      l.date ?? "",
      String(l.quantity),
      (l.unit_cents / 100).toFixed(2),
      (l.amount_cents / 100).toFixed(2),
      inv.currency,
    ]);
  return rows.map((r) => r.map(esc).join(",")).join("\n") + "\n";
}
