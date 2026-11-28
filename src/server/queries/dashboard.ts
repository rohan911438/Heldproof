import "server-only";
import { createClient } from "@/lib/supabase/server";
import {
  buildFunnel,
  clientHealth,
  meetingMetrics,
  periodBounds,
  splitByPeriod,
  type MetricMeeting,
  type PeriodDays,
} from "@/lib/metrics";

export async function getDashboard(agencyId: string, days: PeriodDays) {
  const supabase = await createClient();
  const now = new Date();
  const b = periodBounds(days, now);

  const [meetingsRes, clientsRes, campaignsRes, positiveRes, disputesRes, integrationsRes, reportsRes, evidenceRes] = await Promise.all([
    supabase
      .from("meetings")
      .select("id, state, billing_status, scheduled_for, held_at, amount_cents, not_qualified_reason, campaign_id, client_id")
      .eq("agency_id", agencyId)
      .gte("scheduled_for", b.prevStart.toISOString())
      .limit(5000),
    supabase.from("clients").select("id, name, status").eq("agency_id", agencyId).neq("status", "archived").order("name"),
    supabase.from("campaigns").select("id, client_id, stats").eq("agency_id", agencyId),
    supabase
      .from("events")
      .select("id", { count: "exact", head: true })
      .eq("agency_id", agencyId)
      .eq("type", "positive_reply")
      .gte("occurred_at", b.start.toISOString()),
    supabase.from("disputes").select("id, meeting_id, meeting:meetings(client_id)").eq("agency_id", agencyId).eq("status", "open"),
    supabase.from("integrations").select("id, label, status, last_error").eq("agency_id", agencyId),
    supabase.from("reports").select("id", { count: "exact", head: true }).eq("agency_id", agencyId).eq("status", "draft"),
    supabase.from("meeting_evidence").select("meeting_id").eq("agency_id", agencyId).gte("created_at", b.prevStart.toISOString()).limit(10000),
  ]);

  const all = (meetingsRes.data ?? []) as (MetricMeeting & { id: string; held_at: string | null; client_id: string })[];
  const { current, previous } = splitByPeriod(all, b);
  const cur = meetingMetrics(current, now);
  const prev = meetingMetrics(previous, now);

  // Funnel: sends/replies come from campaign aggregates (as sending tools report them).
  const stats = (campaignsRes.data ?? []).reduce(
    (acc, c) => {
      const s = (c.stats ?? {}) as Record<string, number>;
      acc.sent += Number(s.sent ?? 0);
      acc.replied += Number(s.replied ?? 0);
      return acc;
    },
    { sent: 0, replied: 0 },
  );
  const funnel = buildFunnel({ sent: stats.sent, replied: stats.replied, positive: positiveRes.count ?? 0, booked: cur.booked, held: cur.held, verified: cur.verified });

  // Per-client table.
  const disputesByClient = new Map<string, number>();
  for (const d of disputesRes.data ?? []) {
    const cid = d.meeting?.client_id;
    if (cid) disputesByClient.set(cid, (disputesByClient.get(cid) ?? 0) + 1);
  }
  const clients = (clientsRes.data ?? []).map((c) => {
    const cm = meetingMetrics(current.filter((m) => m.client_id === c.id), now);
    const pm = meetingMetrics(previous.filter((m) => m.client_id === c.id), now);
    return { id: c.id, name: c.name, metrics: cm, health: clientHealth(cm, pm, { openDisputes: disputesByClient.get(c.id) ?? 0 }) };
  });

  // Needs attention.
  const withEvidence = new Set((evidenceRes.data ?? []).map((e) => e.meeting_id));
  const overdue = all.filter((m) => m.state === "booked" && new Date(m.scheduled_for).getTime() < now.getTime() - 24 * 3_600_000);
  const missingProof = all.filter((m) => ["held", "client_verified"].includes(m.state) && !withEvidence.has(m.id));
  const attention = [
    overdue.length && { key: "overdue", label: `${overdue.length} meeting${overdue.length === 1 ? "" : "s"} happened over a day ago but aren't marked held or no-show`, href: "/app/meetings?view=needs_action", tone: "warning" as const },
    (disputesRes.data?.length ?? 0) && { key: "disputes", label: `${disputesRes.data!.length} open dispute${disputesRes.data!.length === 1 ? "" : "s"}`, href: "/app/meetings?view=disputed", tone: "danger" as const },
    ...(integrationsRes.data ?? []).filter((i) => i.status === "error").map((i) => ({ key: `int-${i.id}`, label: `${i.label} connection is broken`, href: "/app/integrations", tone: "danger" as const })),
    cur.awaitingClient && { key: "awaiting", label: `${cur.awaitingClient} held meeting${cur.awaitingClient === 1 ? "" : "s"} awaiting client review`, href: "/app/meetings?view=awaiting_client", tone: "default" as const },
    missingProof.length && { key: "proof", label: `${missingProof.length} held meeting${missingProof.length === 1 ? "" : "s"} without any proof attached`, href: "/app/meetings?view=needs_evidence", tone: "default" as const },
    (reportsRes.count ?? 0) && { key: "reports", label: `${reportsRes.count} report draft${reportsRes.count === 1 ? "" : "s"} ready to review`, href: "/app/reports", tone: "default" as const },
  ].filter(Boolean) as { key: string; label: string; href: string; tone: "default" | "warning" | "danger" }[];

  // Daily series for the sparkline chart (held + verified per day).
  const series: { date: string; booked: number; held: number; verified: number }[] = [];
  for (let i = days - 1; i >= 0; i--) {
    const day = new Date(now.getTime() - i * 86_400_000).toISOString().slice(0, 10);
    series.push({ date: day, booked: 0, held: 0, verified: 0 });
  }
  const byDay = new Map(series.map((s) => [s.date, s]));
  for (const m of current) {
    const s = byDay.get(m.scheduled_for.slice(0, 10));
    if (!s) continue;
    if (m.state !== "rescheduled") s.booked++;
    if (["held", "client_verified", "not_qualified", "disputed"].includes(m.state)) s.held++;
    if (m.state === "client_verified") s.verified++;
  }

  return {
    cur,
    prev,
    funnel,
    clients,
    attention,
    series,
    hasData: all.length > 0 || (clientsRes.data?.length ?? 0) > 0,
    clientCount: clientsRes.data?.length ?? 0,
    integrationCount: integrationsRes.data?.length ?? 0,
  };
}
