/**
 * Pure metric calculations shared by the dashboard, client pages, the portal
 * and AI reports. The AI never computes numbers; it only narrates these.
 */
import type { BillingStatus, MeetingState } from "@/lib/ledger/transitions";

export type MetricMeeting = {
  state: MeetingState;
  billing_status: BillingStatus;
  scheduled_for: string;
  amount_cents: number | null;
  not_qualified_reason?: string | null;
  campaign_id?: string | null;
  client_id?: string;
};

export type MeetingMetrics = {
  booked: number; // all meetings scheduled in the period (excluding reschedule duplicates)
  held: number;
  noShow: number;
  cancelled: number;
  verified: number;
  notQualified: number;
  disputed: number;
  awaitingClient: number;
  upcoming: number;
  showRate: number | null; // held / (held + no-show)
  qualifiedRate: number | null; // verified / (verified + not qualified)
  payableCents: number;
  invoicedCents: number;
  notQualifiedReasons: Record<string, number>;
};

const HELD_STATES: MeetingState[] = ["held", "client_verified", "not_qualified", "disputed"];

export function meetingMetrics(meetings: MetricMeeting[], now = new Date()): MeetingMetrics {
  const m: MeetingMetrics = {
    booked: 0, held: 0, noShow: 0, cancelled: 0, verified: 0, notQualified: 0, disputed: 0,
    awaitingClient: 0, upcoming: 0, showRate: null, qualifiedRate: null, payableCents: 0, invoicedCents: 0,
    notQualifiedReasons: {},
  };
  for (const x of meetings) {
    if (x.state !== "rescheduled") m.booked++;
    if (HELD_STATES.includes(x.state)) m.held++;
    if (x.state === "no_show") m.noShow++;
    if (x.state === "cancelled") m.cancelled++;
    if (x.state === "client_verified") m.verified++;
    if (x.state === "not_qualified") {
      m.notQualified++;
      const r = x.not_qualified_reason ?? "other";
      m.notQualifiedReasons[r] = (m.notQualifiedReasons[r] ?? 0) + 1;
    }
    if (x.state === "disputed") m.disputed++;
    if (x.state === "held") m.awaitingClient++;
    if (x.state === "booked" && new Date(x.scheduled_for) > now) m.upcoming++;
    if (x.billing_status === "payable") m.payableCents += x.amount_cents ?? 0;
    if (x.billing_status === "invoiced" || x.billing_status === "paid") m.invoicedCents += x.amount_cents ?? 0;
  }
  m.showRate = m.held + m.noShow > 0 ? m.held / (m.held + m.noShow) : null;
  m.qualifiedRate = m.verified + m.notQualified > 0 ? m.verified / (m.verified + m.notQualified) : null;
  return m;
}

/** Percentage change, or null when there's no baseline. */
export function pctChange(current: number, previous: number): number | null {
  if (previous === 0) return current === 0 ? 0 : null;
  return ((current - previous) / previous) * 100;
}

/** Change in percentage points between two ratios. */
export function pointChange(current: number | null, previous: number | null): number | null {
  if (current === null || previous === null) return null;
  return (current - previous) * 100;
}

export type PeriodDays = 7 | 30 | 90;
export function periodBounds(days: PeriodDays, now = new Date()) {
  const end = now.getTime();
  const start = end - days * 86_400_000;
  const prevStart = start - days * 86_400_000;
  return { start: new Date(start), end: new Date(end), prevStart: new Date(prevStart) };
}

export function splitByPeriod<T extends { scheduled_for: string }>(rows: T[], b: ReturnType<typeof periodBounds>) {
  const current: T[] = [];
  const previous: T[] = [];
  for (const r of rows) {
    const t = new Date(r.scheduled_for).getTime();
    if (t >= b.start.getTime() && t <= b.end.getTime()) current.push(r);
    else if (t >= b.prevStart.getTime() && t < b.start.getTime()) previous.push(r);
  }
  return { current, previous };
}

/** Simple client health: green / amber / red, with the reasons. Retention Radar (v2) builds on this. */
export type Health = { level: "good" | "watch" | "risk"; reasons: string[] };
export function clientHealth(cur: MeetingMetrics, prev: MeetingMetrics, opts: { openDisputes: number }): Health {
  const reasons: string[] = [];
  const heldDrop = pctChange(cur.held, prev.held);
  if (prev.held >= 3 && heldDrop !== null && heldDrop <= -40) reasons.push(`Held meetings down ${Math.abs(heldDrop).toFixed(0)}%`);
  if (cur.qualifiedRate !== null && cur.verified + cur.notQualified >= 3 && cur.qualifiedRate < 0.6) {
    reasons.push(`Only ${(cur.qualifiedRate * 100).toFixed(0)}% rated qualified`);
  }
  if (opts.openDisputes > 0) reasons.push(`${opts.openDisputes} open dispute${opts.openDisputes === 1 ? "" : "s"}`);
  if (cur.showRate !== null && cur.held + cur.noShow >= 4 && cur.showRate < 0.6) reasons.push(`Show rate ${(cur.showRate * 100).toFixed(0)}%`);
  if (cur.booked === 0 && prev.booked > 0) reasons.push("No meetings booked this period");
  const level = reasons.length >= 2 || opts.openDisputes > 1 ? "risk" : reasons.length === 1 ? "watch" : "good";
  return { level, reasons };
}

export type Funnel = { label: string; value: number }[];
export function buildFunnel(input: { sent: number; replied: number; positive: number; booked: number; held: number; verified: number }): Funnel {
  return [
    { label: "Sent", value: input.sent },
    { label: "Replied", value: input.replied },
    { label: "Positive", value: input.positive },
    { label: "Booked", value: input.booked },
    { label: "Held", value: input.held },
    { label: "Verified", value: input.verified },
  ];
}
