import { after } from "next/server";
import { getAdapter } from "@/lib/integrations";
import { createAdminClient } from "@/lib/supabase/admin";
import { loadSecrets, processDelivery, redactPayload } from "@/server/integrations";
import { rateLimit } from "@/server/rate-limit";

export const dynamic = "force-dynamic";

const MAX_BODY = 1_000_000;
const json = (status: number, body: Record<string, unknown>) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json", "cache-control": "no-store" },
  });

/**
 * POST /api/webhooks/:provider/:token
 * Fast path only: authenticate, log the delivery, respond. Parsing and ledger work run in after().
 */
export async function POST(req: Request, ctx: RouteContext<"/api/webhooks/[provider]/[token]">) {
  const { provider, token } = await ctx.params;
  const adapter = getAdapter(provider);
  if (!adapter || !/^[0-9a-f]{20,64}$/.test(token)) return json(404, { error: "Unknown webhook" });
  // Generous per-endpoint cap: providers burst, but a runaway loop or flood must not swamp the DB.
  if (!(await rateLimit(`webhook:${token}`, 600, 60))) return json(429, { error: "Too many requests" });

  const admin = createAdminClient();
  const { data: integ } = await admin
    .from("integrations")
    .select("id, agency_id, provider, status")
    .eq("webhook_token", token)
    .eq("provider", provider as never)
    .maybeSingle();
  if (!integ || integ.status === "disconnected") return json(404, { error: "Unknown webhook" });

  const len = Number(req.headers.get("content-length") ?? 0);
  if (len > MAX_BODY) return json(413, { error: "Payload too large" });
  const body = await req.text();
  if (body.length > MAX_BODY) return json(413, { error: "Payload too large" });

  const log = (status: "received" | "rejected", error: string | null, payload: unknown) =>
    admin
      .from("webhook_deliveries")
      .insert({
        agency_id: integ.agency_id,
        integration_id: integ.id,
        provider: integ.provider,
        status,
        error,
        payload: payload as never,
        processed_at: status === "rejected" ? new Date().toISOString() : null,
      })
      .select("id")
      .single();

  let parsed: unknown;
  try {
    parsed = JSON.parse(body);
  } catch {
    await log("rejected", "Body is not valid JSON.", null);
    return json(400, { error: "Invalid JSON" });
  }

  if (adapter.signsWebhooks) {
    const { webhookSecret } = await loadSecrets(admin, integ.id);
    const valid =
      !!webhookSecret &&
      (await adapter.verifyWebhookSignature({ headers: req.headers, body }, webhookSecret));
    if (!valid) {
      await log(
        "rejected",
        webhookSecret
          ? "Invalid signature. Check the signing secret matches the one shown in Heldproof."
          : "No signing secret saved for this integration.",
        null,
      );
      return json(401, { error: "Invalid signature" });
    }
  }

  const { data: delivery, error } = await log("received", null, redactPayload(parsed));
  if (error || !delivery)
    return json(500, { error: "Couldn't record the delivery. The sender should retry." });

  const headers = new Headers(req.headers);
  after(() => processDelivery(delivery.id, { headers, body }));
  return json(200, { ok: true, id: delivery.id });
}

export function GET() {
  return json(405, { error: "Use POST" });
}
