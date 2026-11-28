import "server-only";
import { createClient } from "@/lib/supabase/server";

/** Columns a client may see. Never select notes, amounts or internal fields here. */
export const PORTAL_MEETING_COLS =
  "id, state, title, scheduled_for, duration_minutes, held_at, verified_at, verified_via, not_qualified_reason, lead:leads(full_name, email, title, company, linkedin_url)";

export type PortalMeeting = {
  id: string;
  state: string;
  title: string | null;
  scheduled_for: string;
  duration_minutes: number | null;
  held_at: string | null;
  verified_at: string | null;
  verified_via: string | null;
  not_qualified_reason: string | null;
  lead: {
    full_name: string | null;
    email: string;
    title: string | null;
    company: string | null;
    linkedin_url: string | null;
  } | null;
  evidence?: { kind: string; title: string | null; url: string | null }[];
};

export const CLIENT_STATE_LABEL: Record<string, string> = {
  booked: "Upcoming",
  held: "Awaiting your review",
  client_verified: "Qualified",
  not_qualified: "Not a fit",
  disputed: "Under discussion",
  no_show: "No-show",
  cancelled: "Cancelled",
  rescheduled: "Rescheduled",
};

function monthStart(now = new Date()) {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)).toISOString();
}

export async function getPortalHome(clientId: string) {
  const supabase = await createClient();
  const nowIso = new Date().toISOString();
  const [awaiting, upcoming, recent, month] = await Promise.all([
    supabase
      .from("meetings")
      .select(PORTAL_MEETING_COLS)
      .eq("client_id", clientId)
      .eq("state", "held")
      .order("scheduled_for", { ascending: false })
      .limit(20),
    supabase
      .from("meetings")
      .select(PORTAL_MEETING_COLS)
      .eq("client_id", clientId)
      .eq("state", "booked")
      .gte("scheduled_for", nowIso)
      .order("scheduled_for")
      .limit(6),
    supabase
      .from("meetings")
      .select(`${PORTAL_MEETING_COLS}, evidence:meeting_evidence(kind, title, url)`)
      .eq("client_id", clientId)
      .eq("state", "client_verified")
      .order("verified_at", { ascending: false })
      .limit(6),
    supabase
      .from("meetings")
      .select("state")
      .eq("client_id", clientId)
      .gte("scheduled_for", monthStart())
      .lte("scheduled_for", nowIso),
  ]);
  const rows = month.data ?? [];
  const held = rows.filter((r) =>
    ["held", "client_verified", "not_qualified", "disputed"].includes(r.state),
  ).length;
  const verified = rows.filter((r) => r.state === "client_verified").length;
  const reviewed = rows.filter((r) =>
    ["client_verified", "not_qualified"].includes(r.state),
  ).length;
  return {
    awaiting: (awaiting.data ?? []) as unknown as PortalMeeting[],
    upcoming: (upcoming.data ?? []) as unknown as PortalMeeting[],
    recent: (recent.data ?? []) as unknown as PortalMeeting[],
    stats: {
      booked: rows.length,
      held,
      verified,
      qualifiedRate: reviewed ? verified / reviewed : null,
    },
  };
}

export async function listPortalMeetings(
  clientId: string,
  filter: "all" | "review" | "upcoming" | "qualified",
) {
  const supabase = await createClient();
  let q = supabase
    .from("meetings")
    .select(PORTAL_MEETING_COLS)
    .eq("client_id", clientId)
    .order("scheduled_for", { ascending: false })
    .limit(200);
  if (filter === "review") q = q.eq("state", "held");
  if (filter === "upcoming") q = q.eq("state", "booked");
  if (filter === "qualified") q = q.eq("state", "client_verified");
  const { data } = await q;
  return (data ?? []) as unknown as PortalMeeting[];
}

export async function getPortalMeeting(clientId: string, meetingId: string) {
  const supabase = await createClient();
  const { data } = await supabase
    .from("meetings")
    .select(`${PORTAL_MEETING_COLS}, evidence:meeting_evidence(kind, title, url)`)
    .eq("client_id", clientId)
    .eq("id", meetingId)
    .maybeSingle();
  if (!data) return null;
  const [{ data: events }, { data: dispute }] = await Promise.all([
    supabase
      .from("meeting_events")
      .select("id, action, from_state, to_state, actor_type, created_at, metadata")
      .eq("meeting_id", meetingId)
      .order("created_at"),
    supabase
      .from("disputes")
      .select("id, status, dispute_comments(id, author_type, body, created_at)")
      .eq("meeting_id", meetingId)
      .eq("status", "open")
      .maybeSingle(),
  ]);
  return { meeting: data as unknown as PortalMeeting, events: events ?? [], dispute };
}
