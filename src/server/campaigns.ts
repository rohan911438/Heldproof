import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Assigns campaigns to a client (or unassigns them) and keeps derived data in sync:
 * events take their client from the campaign, and unassigned leads seen in those
 * campaigns are attached to the client. Caller must have checked agency access.
 */
export async function assignCampaigns(
  agencyId: string,
  campaignIds: string[],
  clientId: string | null,
) {
  const admin = createAdminClient();
  if (clientId) {
    const { data: c } = await admin
      .from("clients")
      .select("id")
      .eq("id", clientId)
      .eq("agency_id", agencyId)
      .maybeSingle();
    if (!c) throw new Error("Client not found");
  }
  const { data: updated, error } = await admin
    .from("campaigns")
    .update({ client_id: clientId })
    .eq("agency_id", agencyId)
    .in("id", campaignIds)
    .select("id");
  if (error) throw error;
  const ids = (updated ?? []).map((c) => c.id);
  if (!ids.length) return 0;

  await admin
    .from("events")
    .update({ client_id: clientId })
    .eq("agency_id", agencyId)
    .in("campaign_id", ids);

  if (clientId) {
    const { data: leadRows } = await admin
      .from("events")
      .select("lead_id")
      .eq("agency_id", agencyId)
      .in("campaign_id", ids)
      .not("lead_id", "is", null)
      .limit(5000);
    const leadIds = [...new Set((leadRows ?? []).map((r) => r.lead_id!))];
    for (let i = 0; i < leadIds.length; i += 500) {
      await admin
        .from("leads")
        .update({ client_id: clientId })
        .eq("agency_id", agencyId)
        .is("client_id", null)
        .in("id", leadIds.slice(i, i + 500));
    }
  }
  return ids.length;
}

const STOP = new Set([
  "the",
  "and",
  "inc",
  "llc",
  "ltd",
  "co",
  "group",
  "q1",
  "q2",
  "q3",
  "q4",
  "campaign",
  "outbound",
  "test",
  "v1",
  "v2",
  "new",
  "for",
  "of",
]);
const tokens = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .split(" ")
    .filter((t) => t.length > 2 && !STOP.has(t));

/** Suggests the client whose name best matches the campaign name (or null if nothing is close). */
export function suggestClient(
  campaignName: string,
  clients: { id: string; name: string; slug: string }[],
) {
  const ct = new Set(tokens(campaignName));
  const flat = campaignName.toLowerCase().replace(/[^a-z0-9]/g, "");
  let best: { id: string; score: number } | null = null;
  for (const c of clients) {
    const nt = tokens(c.name);
    if (!nt.length) continue;
    let score = nt.filter((t) => ct.has(t)).length / nt.length;
    const compact = c.name.toLowerCase().replace(/[^a-z0-9]/g, "");
    if (compact.length >= 4 && flat.includes(compact)) score = Math.max(score, 1);
    if (nt[0] && nt[0].length >= 4 && flat.includes(nt[0])) score = Math.max(score, 0.6);
    if (score >= 0.5 && (!best || score > best.score)) best = { id: c.id, score };
  }
  return best?.id ?? null;
}
