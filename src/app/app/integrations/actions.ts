"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { fail, ok, userMessage, type ActionResult } from "@/lib/action";
import { getAdapter, PROVIDERS } from "@/lib/integrations";
import { hint, randomSecret } from "@/lib/integrations/crypto";
import { signLikeProvider, TEST_MARKER } from "@/lib/integrations/sign";
import { siteUrl } from "@/lib/site";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireAgency } from "@/server/auth";
import {
  encryptCredentials,
  loadSecrets,
  processDelivery,
  resolveReviewItem,
  syncIntegration,
} from "@/server/integrations";

const uuid = z.uuid();
const done = () => revalidatePath("/app", "layout");

async function owned(agencyId: string, id: string) {
  if (!uuid.safeParse(id).success) return null;
  const { data } = await createAdminClient()
    .from("integrations")
    .select("id, provider, label, is_demo, webhook_token")
    .eq("id", id)
    .eq("agency_id", agencyId)
    .maybeSingle();
  return data;
}

const connectSchema = z.object({
  provider: z.enum(PROVIDERS),
  apiKey: z.string().trim().max(500).optional(),
  label: z.string().trim().max(80).optional(),
});

export async function connectIntegration(
  input: z.input<typeof connectSchema>,
): Promise<ActionResult<{ id: string; message?: string }>> {
  const ctx = await requireAgency("admin");
  const parsed = connectSchema.safeParse(input);
  if (!parsed.success) return fail("Choose a tool to connect.");
  const { provider, apiKey, label } = parsed.data;
  const adapter = getAdapter(provider)!;

  if (adapter.auth === "api_key") {
    if (!apiKey || apiKey.length < 8) return fail(`Paste your ${adapter.name} API key.`);
    const v = await adapter.validateCredentials!({ credentials: apiKey });
    if (!v.ok) return fail(v.error);
  }

  const admin = createAdminClient();
  const { data: integ, error } = await admin
    .from("integrations")
    .insert({
      agency_id: ctx.agency.id,
      provider,
      label: label || adapter.name,
      credentials_hint: apiKey ? hint(apiKey) : null,
      status: "connected",
    })
    .select("id")
    .single();
  if (error || !integ) return fail(userMessage(error, "Couldn't save the integration."));
  const { error: secErr } = await admin.from("integration_secrets").insert({
    integration_id: integ.id,
    credentials_encrypted: apiKey ? await encryptCredentials(apiKey) : null,
    webhook_secret: adapter.signsWebhooks ? randomSecret() : null,
  });
  if (secErr) {
    await admin.from("integrations").delete().eq("id", integ.id);
    return fail("Couldn't store the credentials securely. Nothing was saved.");
  }
  let message: string | undefined;
  if (adapter.auth === "api_key") message = (await syncIntegration(integ.id)).message;
  done();
  return ok({ id: integ.id, message }, `${adapter.name} connected`);
}

export async function replaceApiKey(id: string, apiKey: string): Promise<ActionResult> {
  const ctx = await requireAgency("admin");
  const integ = await owned(ctx.agency.id, id);
  if (!integ) return fail("Integration not found.");
  const adapter = getAdapter(integ.provider);
  if (!adapter?.validateCredentials) return fail("This tool doesn't use an API key.");
  const key = apiKey.trim();
  if (key.length < 8 || key.length > 500) return fail("Paste the full API key.");
  const v = await adapter.validateCredentials({ credentials: key });
  if (!v.ok) return fail(v.error);
  const admin = createAdminClient();
  await admin
    .from("integration_secrets")
    .upsert(
      {
        integration_id: id,
        credentials_encrypted: await encryptCredentials(key),
        updated_at: new Date().toISOString(),
      },
      { onConflict: "integration_id" },
    );
  await admin
    .from("integrations")
    .update({
      credentials_hint: hint(key),
      status: "connected",
      consecutive_failures: 0,
      last_error: null,
    })
    .eq("id", id);
  const r = await syncIntegration(id);
  done();
  return ok(undefined, `Key updated. ${r.message}`);
}

export async function setSigningSecret(id: string, secret: string): Promise<ActionResult> {
  const ctx = await requireAgency("admin");
  const integ = await owned(ctx.agency.id, id);
  if (!integ) return fail("Integration not found.");
  const s = secret.trim();
  if (s.length < 16 || s.length > 300 || /\s/.test(s))
    return fail("Paste the full signing secret (no spaces).");
  await createAdminClient()
    .from("integration_secrets")
    .upsert(
      { integration_id: id, webhook_secret: s, updated_at: new Date().toISOString() },
      { onConflict: "integration_id" },
    );
  done();
  return ok(undefined, "Signing secret saved");
}

export async function revealSigningSecret(
  id: string,
): Promise<ActionResult<{ secret: string | null }>> {
  const ctx = await requireAgency("admin");
  const integ = await owned(ctx.agency.id, id);
  if (!integ) return fail("Integration not found.");
  const { webhookSecret } = await loadSecrets(createAdminClient(), id);
  return ok({ secret: webhookSecret });
}

export async function setDefaultClient(id: string, clientId: string | null): Promise<ActionResult> {
  const ctx = await requireAgency("admin");
  const integ = await owned(ctx.agency.id, id);
  if (!integ) return fail("Integration not found.");
  const admin = createAdminClient();
  if (clientId) {
    const { data: c } = await admin
      .from("clients")
      .select("id")
      .eq("id", clientId)
      .eq("agency_id", ctx.agency.id)
      .maybeSingle();
    if (!c) return fail("Client not found.");
  }
  const { data: cur } = await admin.from("integrations").select("settings").eq("id", id).single();
  const settings = {
    ...((cur?.settings as Record<string, unknown>) ?? {}),
    defaultClientId: clientId,
  };
  const { error } = await admin.from("integrations").update({ settings }).eq("id", id);
  if (error) return fail(userMessage(error));
  done();
  return ok(undefined, clientId ? "Default client saved" : "Default client cleared");
}

export async function syncNow(id: string): Promise<ActionResult> {
  const ctx = await requireAgency("admin");
  if (!(await owned(ctx.agency.id, id))) return fail("Integration not found.");
  const r = await syncIntegration(id);
  done();
  return r.ok ? ok(undefined, r.message) : fail(r.message);
}

/** Sends a signed test delivery to this integration's real webhook URL (no data is created). */
export async function sendTestEvent(id: string): Promise<ActionResult> {
  const ctx = await requireAgency("admin");
  const integ = await owned(ctx.agency.id, id);
  if (!integ) return fail("Integration not found.");
  const adapter = getAdapter(integ.provider);
  if (!adapter) return fail("Unknown provider.");
  const { webhookSecret } = await loadSecrets(createAdminClient(), id);
  const body = JSON.stringify({ [TEST_MARKER]: true, sent_at: new Date().toISOString() });
  const headers =
    adapter.signsWebhooks && webhookSecret
      ? await signLikeProvider(adapter.id, webhookSecret, body)
      : {};
  try {
    const res = await fetch(`${siteUrl()}/api/webhooks/${integ.provider}/${integ.webhook_token}`, {
      method: "POST",
      headers: { "content-type": "application/json", ...headers },
      body,
      signal: AbortSignal.timeout(10_000),
    });
    done();
    if (res.ok) return ok(undefined, "Test event received ✓");
    return fail(
      res.status === 401
        ? "The test was rejected: signature check failed."
        : `The webhook returned ${res.status}.`,
    );
  } catch {
    return fail("Couldn't reach the webhook URL. Check the app URL setting.");
  }
}

export async function retryDelivery(deliveryId: string): Promise<ActionResult> {
  const ctx = await requireAgency("admin");
  if (!uuid.safeParse(deliveryId).success) return fail("Delivery not found.");
  const admin = createAdminClient();
  const { data: d } = await admin
    .from("webhook_deliveries")
    .select("id, payload, attempts, status")
    .eq("id", deliveryId)
    .eq("agency_id", ctx.agency.id)
    .maybeSingle();
  if (!d) return fail("Delivery not found.");
  if (d.status === "rejected" || d.payload == null)
    return fail(
      "Rejected deliveries can't be retried. Ask the tool to resend after fixing the secret.",
    );
  await admin
    .from("webhook_deliveries")
    .update({ status: "received", attempts: d.attempts + 1, error: null })
    .eq("id", d.id);
  await processDelivery(d.id, { headers: new Headers(), body: JSON.stringify(d.payload) });
  const { data: after } = await admin
    .from("webhook_deliveries")
    .select("status, error")
    .eq("id", d.id)
    .single();
  done();
  return after?.status === "failed"
    ? fail(after.error ?? "Still failing.")
    : ok(undefined, "Delivery processed");
}

export async function resolveReview(
  itemId: string,
  choice: { meetingId?: string; clientId?: string; dismiss?: boolean },
): Promise<ActionResult> {
  const ctx = await requireAgency("admin");
  if (!uuid.safeParse(itemId).success) return fail("Item not found.");
  if (choice.meetingId && !uuid.safeParse(choice.meetingId).success)
    return fail("Meeting not found.");
  if (choice.clientId && !uuid.safeParse(choice.clientId).success) return fail("Client not found.");
  const r = await resolveReviewItem(ctx.agency.id, itemId, ctx.user.id, choice);
  done();
  return r.ok ? ok(undefined, r.message) : fail(r.message);
}

export async function disconnectIntegration(id: string): Promise<ActionResult> {
  const ctx = await requireAgency("admin");
  const integ = await owned(ctx.agency.id, id);
  if (!integ) return fail("Integration not found.");
  const admin = createAdminClient();
  // Keep campaigns, events and meetings; drop credentials and stop accepting webhooks.
  await admin.from("integration_secrets").delete().eq("integration_id", id);
  await admin
    .from("integrations")
    .update({ status: "disconnected", credentials_hint: null, last_error: null })
    .eq("id", id);
  done();
  return ok(undefined, `${integ.label} disconnected. Its history stays in Heldproof.`);
}
