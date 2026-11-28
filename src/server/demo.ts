import "server-only";
import { generateDemoData } from "@/lib/demo/generate";
import { createAdminClient } from "@/lib/supabase/admin";
import type { AgencyContext } from "./auth";

type Admin = ReturnType<typeof createAdminClient>;

async function insertBatched(admin: Admin, table: string, rows: Record<string, unknown>[], size = 500) {
  for (let i = 0; i < rows.length; i += size) {
    // Table names come from our own code; rows are generated, not user input.
    const { error } = await admin.from(table as never).insert(rows.slice(i, i + size) as never);
    if (error) throw new Error(`Demo insert into ${table} failed: ${error.message}`);
  }
}

export async function hasDemoData(agencyId: string) {
  const admin = createAdminClient();
  const { count } = await admin.from("clients").select("id", { count: "exact", head: true }).eq("agency_id", agencyId).eq("is_demo", true);
  return (count ?? 0) > 0;
}

/**
 * Loads a full, realistic demo dataset into the agency. Idempotent: does
 * nothing if demo data already exists. Cleans up after itself on failure.
 */
export async function loadDemoData(ctx: AgencyContext) {
  const admin = createAdminClient();
  if (await hasDemoData(ctx.agency.id)) return { loaded: false };

  // Different agencies get different (but stable) data.
  const seed = parseInt(ctx.agency.id.replace(/-/g, "").slice(0, 8), 16);
  const d = generateDemoData({ agencyId: ctx.agency.id, ownerId: ctx.user.id, seed });

  try {
    await insertBatched(admin, "clients", d.clients);
    await insertBatched(admin, "billing_rules", d.billingRules);
    await insertBatched(admin, "integrations", d.integrations);
    await insertBatched(admin, "campaigns", d.campaigns);
    await insertBatched(admin, "leads", d.leads);
    await insertBatched(admin, "events", d.events);
    // Originals before reschedules (self-reference).
    const originals = d.meetings.filter((m) => !m.rescheduled_from);
    const reschedules = d.meetings.filter((m) => m.rescheduled_from);
    await insertBatched(admin, "meetings", originals);
    await insertBatched(admin, "meetings", reschedules);
    await insertBatched(admin, "meeting_evidence", d.evidence);
    await insertBatched(admin, "meeting_events", d.meetingEvents);
    await insertBatched(admin, "disputes", d.disputes);
    await insertBatched(admin, "dispute_comments", d.disputeComments);
  } catch (err) {
    await admin.rpc("purge_demo_data", { p_agency_id: ctx.agency.id });
    throw err;
  }
  return { loaded: true, meetings: d.meetings.length };
}

export async function removeDemoData(ctx: AgencyContext) {
  const admin = createAdminClient();
  const { error } = await admin.rpc("purge_demo_data", { p_agency_id: ctx.agency.id });
  if (error) throw error;
}

/**
 * Creates fresh activity "now" on demo clients: a held meeting awaiting review
 * and a new booking, so the live flows can be tried end to end.
 */
export async function simulateActivity(ctx: AgencyContext) {
  const admin = createAdminClient();
  const { data: client } = await admin
    .from("clients")
    .select("id, name")
    .eq("agency_id", ctx.agency.id)
    .eq("is_demo", true)
    .limit(1)
    .maybeSingle();
  if (!client) throw new Error("Load demo data first.");

  const { data: leads } = await admin
    .from("leads")
    .select("id, full_name")
    .eq("client_id", client.id)
    .eq("is_demo", true)
    .limit(30);
  const pool = leads ?? [];
  const pick = () => pool[Math.floor(Math.random() * pool.length)];
  const now = Date.now();
  const lead1 = pick();
  const lead2 = pick();

  const heldId = crypto.randomUUID();
  const bookedId = crypto.randomUUID();
  const scheduled = new Date(now - 60 * 60_000).toISOString();
  await admin.from("meetings").insert([
    { id: heldId, agency_id: ctx.agency.id, client_id: client.id, lead_id: lead1?.id ?? null, state: "booked", title: `Intro call with ${lead1?.full_name ?? "a prospect"}`, scheduled_for: scheduled, duration_minutes: 30, source: "demo", is_demo: true },
    { id: bookedId, agency_id: ctx.agency.id, client_id: client.id, lead_id: lead2?.id ?? null, state: "booked", title: `Intro call with ${lead2?.full_name ?? "a prospect"}`, scheduled_for: new Date(now + 2 * 86_400_000).toISOString(), duration_minutes: 30, source: "demo", is_demo: true },
  ]);
  await admin.from("meeting_events").insert([
    { meeting_id: heldId, agency_id: ctx.agency.id, actor_type: "integration", action: "created", to_state: "booked", metadata: { source: "demo", simulated: true } },
    { meeting_id: bookedId, agency_id: ctx.agency.id, actor_type: "integration", action: "created", to_state: "booked", metadata: { source: "demo", simulated: true } },
  ]);
  await admin.from("meeting_evidence").insert({ meeting_id: heldId, agency_id: ctx.agency.id, kind: "recording", title: "Recording · 30 min", url: `https://recordings.example/demo/${heldId.slice(0, 8)}`, summary: "Simulated recording.", source: "fathom" });
  const { error } = await admin.rpc("transition_meeting", {
    p_meeting_id: heldId,
    p_to_state: "held",
    p_note: "Recording detected (simulated)",
    p_actor: "integration",
  });
  if (error) throw error;
  return { heldId, bookedId, clientName: client.name };
}
