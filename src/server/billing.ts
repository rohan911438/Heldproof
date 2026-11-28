import "server-only";
import {
  calculateInvoice,
  monthPeriod,
  type BillableMeeting,
  type BillingRule,
  type Period,
} from "@/lib/billing/calculate";
import { createClient } from "@/lib/supabase/server";

type Supa = Awaited<ReturnType<typeof createClient>>;

export function currentMonth(now = new Date()) {
  return now.toISOString().slice(0, 7);
}
export function shiftMonth(month: string, delta: number) {
  const [y, m] = month.split("-").map(Number) as [number, number];
  const d = new Date(Date.UTC(y, m - 1 + delta, 1));
  return d.toISOString().slice(0, 7);
}
export function monthLabel(month: string) {
  return new Intl.DateTimeFormat("en", { month: "long", year: "numeric", timeZone: "UTC" }).format(
    new Date(`${month}-01T00:00:00Z`),
  );
}

const MEETING_COLS =
  "id, scheduled_for, state, billing_status, amount_cents, lead:leads(full_name, email, company)";

function toBillable(
  rows: {
    id: string;
    scheduled_for: string;
    state: string;
    billing_status: string;
    amount_cents: number | null;
    lead: unknown;
  }[],
): BillableMeeting[] {
  return rows.map((m) => {
    const lead = m.lead as {
      full_name: string | null;
      email: string;
      company: string | null;
    } | null;
    return {
      id: m.id,
      scheduled_for: m.scheduled_for,
      state: m.state,
      billing_status: m.billing_status,
      amount_cents: m.amount_cents,
      lead_name: lead?.full_name || lead?.email || null,
      company: lead?.company ?? null,
    };
  });
}

export async function loadInvoiceInputs(supabase: Supa, clientId: string, period: Period) {
  const [meetings, rules] = await Promise.all([
    supabase
      .from("meetings")
      .select(MEETING_COLS)
      .eq("client_id", clientId)
      .gte("scheduled_for", `${period.start}T00:00:00Z`)
      .lte("scheduled_for", `${period.end}T23:59:59.999Z`)
      .order("scheduled_for"),
    supabase
      .from("billing_rules")
      .select(
        "model, price_per_meeting_cents, retainer_cents, monthly_cap_cents, currency, effective_from",
      )
      .eq("client_id", clientId)
      .order("effective_from"),
  ]);
  return { meetings: toBillable(meetings.data ?? []), rules: (rules.data ?? []) as BillingRule[] };
}

export type OverviewRow = {
  clientId: string;
  clientName: string;
  currency: string;
  payableCount: number;
  meetingsCents: number;
  retainerCents: number;
  totalCents: number;
  awaitingVerification: number;
  openDisputes: number;
  hasRule: boolean;
  invoice: {
    id: string;
    number: string;
    status: string;
    subtotal_cents: number;
    currency: string;
  } | null;
};

export async function getBillingOverview(agencyId: string, month: string): Promise<OverviewRow[]> {
  const supabase = await createClient();
  const period = monthPeriod(month);
  const range = { from: `${period.start}T00:00:00Z`, to: `${period.end}T23:59:59.999Z` };
  const [{ data: clients }, { data: meetings }, { data: rules }, { data: invoices }] =
    await Promise.all([
      supabase
        .from("clients")
        .select("id, name")
        .eq("agency_id", agencyId)
        .neq("status", "archived")
        .order("name"),
      supabase
        .from("meetings")
        .select(`client_id, ${MEETING_COLS}`)
        .eq("agency_id", agencyId)
        .gte("scheduled_for", range.from)
        .lte("scheduled_for", range.to),
      supabase
        .from("billing_rules")
        .select(
          "client_id, model, price_per_meeting_cents, retainer_cents, monthly_cap_cents, currency, effective_from, clients!inner(agency_id)",
        )
        .eq("clients.agency_id", agencyId),
      supabase
        .from("invoices")
        .select("id, client_id, number, status, subtotal_cents, currency, created_at")
        .eq("agency_id", agencyId)
        .eq("period_start", period.start)
        .neq("status", "void")
        .order("created_at", { ascending: false }),
    ]);
  return (clients ?? []).map((c) => {
    const mine = (meetings ?? []).filter((m) => m.client_id === c.id);
    const myRules = (rules ?? []).filter((r) => r.client_id === c.id) as unknown as BillingRule[];
    const calc = calculateInvoice(toBillable(mine), myRules, period);
    const inv = (invoices ?? []).find((i) => i.client_id === c.id) ?? null;
    return {
      clientId: c.id,
      clientName: c.name,
      currency: calc.currency,
      payableCount: calc.meetingCount,
      meetingsCents: calc.lines
        .filter((l) => l.kind === "meeting" || l.kind === "cap_adjustment")
        .reduce((s, l) => s + l.amount_cents, 0),
      retainerCents: calc.lines
        .filter((l) => l.kind === "retainer")
        .reduce((s, l) => s + l.amount_cents, 0),
      totalCents: calc.subtotal_cents,
      awaitingVerification: mine.filter((m) => m.state === "held" && m.billing_status === "pending")
        .length,
      openDisputes: mine.filter((m) => m.state === "disputed").length,
      hasRule: myRules.length > 0,
      invoice: inv
        ? {
            id: inv.id,
            number: inv.number,
            status: inv.status,
            subtotal_cents: inv.subtotal_cents,
            currency: inv.currency,
          }
        : null,
    };
  });
}

/** Everything needed to render an invoice (detail page, PDF, evidence page). Uses the given client so RLS applies. */
export async function getInvoiceFull(supabase: Supa, where: { id?: string; shareToken?: string }) {
  let q = supabase
    .from("invoices")
    .select(
      "id, number, status, currency, subtotal_cents, period_start, period_end, notes, sent_at, paid_at, voided_at, void_reason, share_token, created_at, client:clients(id, name, slug), agency:agencies(id, name, slug, logo_url, brand_color, invoice_prefix)",
    );
  q = where.id ? q.eq("id", where.id) : q.eq("share_token", where.shareToken!);
  const { data: inv } = await q.maybeSingle();
  if (!inv) return null;
  const { data: lines } = await supabase
    .from("invoice_lines")
    .select("id, kind, description, quantity, unit_cents, amount_cents, position, meeting_id")
    .eq("invoice_id", inv.id)
    .order("position");
  const meetingIds = (lines ?? []).map((l) => l.meeting_id).filter(Boolean) as string[];
  const [{ data: meetings }, { data: evidence }] = meetingIds.length
    ? await Promise.all([
        supabase
          .from("meetings")
          .select(
            "id, scheduled_for, held_at, state, verified_at, verified_via, verified_by, lead:leads(full_name, email, title, company)",
          )
          .in("id", meetingIds),
        supabase
          .from("meeting_evidence")
          .select("meeting_id, kind, title, url, visible_to_client")
          .in("meeting_id", meetingIds),
      ])
    : [{ data: [] }, { data: [] }];
  const verifierIds = [
    ...new Set((meetings ?? []).map((m) => m.verified_by).filter(Boolean)),
  ] as string[];
  const { data: verifiers } = verifierIds.length
    ? await supabase.from("profiles").select("id, full_name, email").in("id", verifierIds)
    : { data: [] };
  const vName = new Map((verifiers ?? []).map((p) => [p.id, p.full_name || p.email]));
  const byId = new Map(
    (meetings ?? []).map((m) => [
      m.id,
      {
        ...m,
        lead: m.lead as {
          full_name: string | null;
          email: string;
          title: string | null;
          company: string | null;
        } | null,
        verifierName: m.verified_by ? (vName.get(m.verified_by) ?? null) : null,
        evidence: (evidence ?? []).filter((e) => e.meeting_id === m.id),
      },
    ]),
  );
  return {
    invoice: inv,
    client: inv.client as { id: string; name: string; slug: string },
    agency: inv.agency as {
      id: string;
      name: string;
      slug: string;
      logo_url: string | null;
      brand_color: string;
      invoice_prefix: string;
    },
    lines: (lines ?? []).map((l) => ({
      ...l,
      meeting: l.meeting_id ? (byId.get(l.meeting_id) ?? null) : null,
    })),
  };
}
export type InvoiceFull = NonNullable<Awaited<ReturnType<typeof getInvoiceFull>>>;
