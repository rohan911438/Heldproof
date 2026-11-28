import "server-only";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import type { BillingStatus, MeetingState } from "@/lib/ledger/transitions";

export const MEETING_VIEWS = ["all", "needs_action", "needs_evidence", "awaiting_client", "disputed", "payable", "upcoming"] as const;
export type MeetingView = (typeof MEETING_VIEWS)[number];

export const meetingFiltersSchema = z.object({
  view: z.enum(MEETING_VIEWS).catch("all"),
  client: z.string().uuid().optional().catch(undefined),
  q: z.string().trim().max(80).optional().catch(undefined),
  range: z.enum(["7", "30", "90", "365", "all"]).catch("90"),
  page: z.coerce.number().int().min(1).catch(1),
});
export type MeetingFilters = z.infer<typeof meetingFiltersSchema>;

export type MeetingRow = {
  id: string;
  state: MeetingState;
  billing_status: BillingStatus;
  scheduled_for: string;
  held_at: string | null;
  source: string;
  amount_cents: number | null;
  currency: string | null;
  client: { id: string; name: string } | null;
  lead: { full_name: string | null; email: string; title: string | null; company: string | null } | null;
  evidenceKinds: string[];
};

const PAGE_SIZE = 25;
const MAX_ROWS = 1000;

export async function listMeetings(agencyId: string, f: MeetingFilters) {
  const supabase = await createClient();
  const now = Date.now();
  let q = supabase
    .from("meetings")
    .select(
      "id, state, billing_status, scheduled_for, held_at, source, amount_cents, currency, client:clients(id, name), lead:leads(full_name, email, title, company), evidence:meeting_evidence(kind)",
    )
    .eq("agency_id", agencyId)
    .order("scheduled_for", { ascending: f.view === "upcoming" })
    .limit(MAX_ROWS);

  if (f.client) q = q.eq("client_id", f.client);
  if (f.range !== "all" && f.view !== "upcoming") {
    q = q.gte("scheduled_for", new Date(now - Number(f.range) * 86_400_000).toISOString());
  }
  switch (f.view) {
    case "needs_action":
      q = q.eq("state", "booked").lt("scheduled_for", new Date(now - 60 * 60_000).toISOString());
      break;
    case "needs_evidence":
      q = q.in("state", ["held", "client_verified", "disputed"]);
      break;
    case "awaiting_client":
      q = q.eq("state", "held");
      break;
    case "disputed":
      q = q.eq("state", "disputed");
      break;
    case "payable":
      q = q.eq("billing_status", "payable");
      break;
    case "upcoming":
      q = q.eq("state", "booked").gte("scheduled_for", new Date(now).toISOString());
      break;
  }

  const { data, error } = await q;
  if (error) throw error;

  let rows: MeetingRow[] = (data ?? []).map((m) => ({
    id: m.id,
    state: m.state,
    billing_status: m.billing_status,
    scheduled_for: m.scheduled_for,
    held_at: m.held_at,
    source: m.source,
    amount_cents: m.amount_cents,
    currency: m.currency,
    client: m.client,
    lead: m.lead,
    evidenceKinds: (m.evidence ?? []).map((e) => e.kind),
  }));

  if (f.view === "needs_evidence") rows = rows.filter((r) => r.evidenceKinds.length === 0);
  if (f.q) {
    const needle = f.q.toLowerCase();
    rows = rows.filter((r) =>
      [r.lead?.full_name, r.lead?.email, r.lead?.company, r.client?.name].some((v) => v?.toLowerCase().includes(needle)),
    );
  }

  const total = rows.length;
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const page = Math.min(f.page, pages);
  return { rows: rows.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE), total, page, pages, truncated: (data?.length ?? 0) >= MAX_ROWS };
}

export async function viewCounts(agencyId: string) {
  const supabase = await createClient();
  const now = Date.now();
  const head = { count: "exact" as const, head: true };
  const [needsAction, awaiting, disputed, payable] = await Promise.all([
    supabase.from("meetings").select("id", head).eq("agency_id", agencyId).eq("state", "booked").lt("scheduled_for", new Date(now - 3_600_000).toISOString()),
    supabase.from("meetings").select("id", head).eq("agency_id", agencyId).eq("state", "held"),
    supabase.from("meetings").select("id", head).eq("agency_id", agencyId).eq("state", "disputed"),
    supabase.from("meetings").select("id", head).eq("agency_id", agencyId).eq("billing_status", "payable"),
  ]);
  return {
    needs_action: needsAction.count ?? 0,
    awaiting_client: awaiting.count ?? 0,
    disputed: disputed.count ?? 0,
    payable: payable.count ?? 0,
  };
}

export async function getMeetingDetail(agencyId: string, meetingId: string) {
  const supabase = await createClient();
  const { data: m } = await supabase
    .from("meetings")
    .select(
      "*, client:clients(id, name, slug, auto_confirm_days), lead:leads(id, full_name, email, title, company, linkedin_url), campaign:campaigns(id, name), invoice:invoices!meetings_invoice_fk(id, number, status)",
    )
    .eq("id", meetingId)
    .eq("agency_id", agencyId)
    .maybeSingle();
  if (!m) return null;

  const [evidence, events, disputes, rule, rescheduledTo] = await Promise.all([
    supabase.from("meeting_evidence").select("*").eq("meeting_id", meetingId).order("captured_at"),
    supabase.from("meeting_events").select("*").eq("meeting_id", meetingId).order("created_at"),
    supabase.from("disputes").select("*, comments:dispute_comments(*)").eq("meeting_id", meetingId).order("created_at"),
    supabase.rpc("current_billing_rule", { p_client_id: m.client_id }),
    supabase.from("meetings").select("id, scheduled_for").eq("rescheduled_from", meetingId).maybeSingle(),
  ]);

  // Resolve actor names for the timeline and comments.
  const userIds = new Set<string>();
  for (const e of events.data ?? []) if (e.actor_id) userIds.add(e.actor_id);
  for (const d of disputes.data ?? []) for (const c of d.comments ?? []) userIds.add(c.author_id);
  if (m.verified_by) userIds.add(m.verified_by);
  const { data: profiles } = userIds.size
    ? await supabase.from("profiles").select("id, full_name, email").in("id", [...userIds])
    : { data: [] as { id: string; full_name: string | null; email: string }[] };
  const names = Object.fromEntries((profiles ?? []).map((p) => [p.id, p.full_name || p.email]));

  return {
    meeting: m,
    evidence: evidence.data ?? [],
    events: events.data ?? [],
    disputes: disputes.data ?? [],
    rule: (rule.data as { model: string; price_per_meeting_cents: number; currency: string } | null) ?? null,
    rescheduledTo: rescheduledTo.data,
    names,
  };
}
export type MeetingDetail = NonNullable<Awaited<ReturnType<typeof getMeetingDetail>>>;
