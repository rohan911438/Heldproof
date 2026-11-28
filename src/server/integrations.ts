import "server-only";
import { getServerEnv } from "@/lib/env";
import {
  getAdapter,
  normalize,
  ProviderError,
  type NormalizedEvent,
  type NormalizedEventInput,
  type WebhookRequest,
} from "@/lib/integrations";
import { decryptSecret, encryptSecret } from "@/lib/integrations/crypto";
import { emailDomain, matchHeldSignal, type MatchCandidate } from "@/lib/integrations/match";
import { isTestBody } from "@/lib/integrations/sign";
import { createAdminClient } from "@/lib/supabase/admin";
import type { Database } from "@/lib/supabase/types";
import { notifyAgency } from "./notify";

type Admin = ReturnType<typeof createAdminClient>;
type MeetingSource = Database["public"]["Enums"]["meeting_source"];
export type IntegrationRow = {
  id: string;
  agency_id: string;
  provider: string;
  label: string;
  status: string;
  settings: unknown;
  is_demo: boolean;
  consecutive_failures: number;
};

const FAILURE_THRESHOLD = 3;

export function credentialsKey() {
  const env = getServerEnv();
  return env.CREDENTIALS_ENCRYPTION_KEY ?? `heldproof-credentials:${env.SUPABASE_SECRET_KEY}`;
}
export const encryptCredentials = async (plain: string) => encryptSecret(plain, credentialsKey());

export async function loadSecrets(admin: Admin, integrationId: string) {
  const { data } = await admin
    .from("integration_secrets")
    .select("credentials_encrypted, webhook_secret")
    .eq("integration_id", integrationId)
    .maybeSingle();
  let credentials: string | null = null;
  if (data?.credentials_encrypted) {
    try {
      credentials = await decryptSecret(data.credentials_encrypted, credentialsKey());
    } catch {
      credentials = null; // key rotated or corrupted: treated as missing credentials
    }
  }
  return { credentials, webhookSecret: data?.webhook_secret ?? null };
}

function defaultClientId(settings: unknown) {
  const id = (settings as { defaultClientId?: unknown } | null)?.defaultClientId;
  return typeof id === "string" && /^[0-9a-f-]{36}$/.test(id) ? id : null;
}
const likeEscape = (s: string) => s.replace(/[\\%_]/g, (c) => `\\${c}`);

/** Redact anything that looks like a credential before a payload is stored. */
export function redactPayload(value: unknown, depth = 0): unknown {
  if (depth > 6) return "[…]";
  if (Array.isArray(value)) return value.slice(0, 50).map((v) => redactPayload(v, depth + 1));
  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value)) {
      out[k] = /secret|token|password|api[_-]?key|authorization|signature/i.test(k)
        ? "[redacted]"
        : redactPayload(v, depth + 1);
    }
    return out;
  }
  if (typeof value === "string" && value.length > 4000) return `${value.slice(0, 4000)}…`;
  return value;
}

// ───────────────────────────────── Health ─────────────────────────────────

export async function recordSuccess(admin: Admin, integ: IntegrationRow, synced = false) {
  await admin
    .from("integrations")
    .update({
      status: "connected",
      consecutive_failures: 0,
      last_error: null,
      ...(synced ? { last_synced_at: new Date().toISOString() } : {}),
    })
    .eq("id", integ.id);
}

export async function recordFailure(admin: Admin, integ: IntegrationRow, message: string) {
  const failures = integ.consecutive_failures + 1;
  const broken = failures >= FAILURE_THRESHOLD;
  await admin
    .from("integrations")
    .update({
      consecutive_failures: failures,
      last_error: message.slice(0, 500),
      ...(broken ? { status: "error" as const } : {}),
    })
    .eq("id", integ.id);
  if (broken && integ.status !== "error") {
    await notifyAgency(
      integ.agency_id,
      {
        type: "integration_error",
        title: `${integ.label} stopped syncing`,
        body: message.slice(0, 200),
        href: `/app/integrations/${integ.id}`,
      },
      { adminsOnly: true },
    );
  }
}

// ──────────────────────────────── Ingestion ───────────────────────────────

export type IngestResult = {
  processed: number;
  duplicates: number;
  review: number;
  errors: string[];
};

async function upsertCampaign(
  admin: Admin,
  integ: IntegrationRow,
  c: { external_id: string; name?: string | null },
) {
  const { data: existing } = await admin
    .from("campaigns")
    .select("id, client_id")
    .eq("integration_id", integ.id)
    .eq("external_id", c.external_id)
    .maybeSingle();
  if (existing) return existing;
  const { data } = await admin
    .from("campaigns")
    .upsert(
      {
        agency_id: integ.agency_id,
        integration_id: integ.id,
        external_id: c.external_id,
        name: c.name || `Campaign ${c.external_id}`,
      },
      { onConflict: "integration_id,external_id" },
    )
    .select("id, client_id")
    .single();
  return data;
}

async function upsertLead(
  admin: Admin,
  integ: IntegrationRow,
  e: NormalizedEvent,
  clientId: string | null,
) {
  const { data: found } = await admin
    .from("leads")
    .select("id, client_id, full_name, company")
    .eq("agency_id", integ.agency_id)
    .ilike("email", likeEscape(e.lead.email))
    .maybeSingle();
  if (found) {
    const patch: { client_id?: string; full_name?: string; company?: string } = {};
    if (!found.client_id && clientId) patch.client_id = clientId;
    if (!found.full_name && e.lead.name) patch.full_name = e.lead.name;
    if (!found.company && e.lead.company) patch.company = e.lead.company;
    if (Object.keys(patch).length) await admin.from("leads").update(patch).eq("id", found.id);
    return { id: found.id, client_id: found.client_id ?? clientId };
  }
  const { data, error } = await admin
    .from("leads")
    .insert({
      agency_id: integ.agency_id,
      client_id: clientId,
      email: e.lead.email,
      full_name: e.lead.name ?? null,
      title: e.lead.title ?? null,
      company: e.lead.company ?? null,
      company_domain: emailDomain(e.lead.email),
      is_demo: integ.is_demo,
    })
    .select("id, client_id")
    .single();
  if (error?.code === "23505") return upsertLead(admin, integ, e, clientId); // raced with a concurrent insert
  if (error || !data)
    throw new Error(`Couldn't save the lead: ${error?.message ?? "unknown error"}`);
  return data;
}

async function addReview(
  admin: Admin,
  integ: IntegrationRow,
  kind: "ambiguous_held" | "unmatched_held" | "no_client",
  title: string,
  e: NormalizedEvent,
  extra: Record<string, unknown> = {},
) {
  const details = { event: { ...e, raw: undefined }, ...extra };
  await admin
    .from("integration_review_items")
    .upsert(
      {
        agency_id: integ.agency_id,
        integration_id: integ.id,
        kind,
        title,
        details: details as never,
        dedupe_key: `${kind}:${e.provider_event_id}`,
      },
      { onConflict: "agency_id,dedupe_key", ignoreDuplicates: true },
    );
}

async function findMeetingByBooking(
  admin: Admin,
  agencyId: string,
  source: string,
  externalId: string,
) {
  const { data } = await admin
    .from("meetings")
    .select("id, state, client_id")
    .eq("agency_id", agencyId)
    .eq("source", source as MeetingSource)
    .eq("external_booking_id", externalId)
    .maybeSingle();
  return data;
}

async function transition(
  admin: Admin,
  meetingId: string,
  to: Database["public"]["Enums"]["meeting_state"],
  extra: Record<string, unknown>,
  metadata: Record<string, unknown>,
) {
  const { data, error } = await admin.rpc("transition_meeting", {
    p_meeting_id: meetingId,
    p_to_state: to,
    p_actor: "integration",
    p_metadata: metadata as never,
    ...extra,
  });
  if (error) throw new Error(`Ledger refused ${to}: ${error.message}`);
  return data as { new_meeting_id?: string } | null;
}

async function createMeeting(
  admin: Admin,
  integ: IntegrationRow,
  e: NormalizedEvent,
  clientId: string,
  leadId: string,
  campaignId: string | null,
) {
  const b = e.booking!;
  const duration = b.end
    ? Math.min(600, Math.max(1, Math.round((Date.parse(b.end) - Date.parse(b.start)) / 60000)))
    : 30;
  const { data, error } = await admin
    .from("meetings")
    .insert({
      agency_id: integ.agency_id,
      client_id: clientId,
      lead_id: leadId,
      campaign_id: campaignId,
      scheduled_for: b.start,
      duration_minutes: duration,
      title: b.title || `Meeting with ${e.lead.name || e.lead.email}`,
      source: integ.provider as MeetingSource,
      external_booking_id: b.external_id,
      booked_at: e.occurred_at,
      is_demo: integ.is_demo,
    })
    .select("id")
    .single();
  if (error?.code === "23505") return null; // already created from an earlier delivery
  if (error) throw new Error(`Couldn't create the meeting: ${error.message}`);
  return data.id;
}

async function attachEvidence(
  admin: Admin,
  integ: IntegrationRow,
  meetingId: string,
  e: NormalizedEvent,
) {
  const h = e.held!;
  const source = integ.provider;
  const items: {
    kind: Database["public"]["Enums"]["evidence_kind"];
    title: string;
    url?: string | null;
    summary?: string | null;
  }[] = [];
  const name = getAdapter(source)?.name ?? source;
  if (h.recording_url)
    items.push({
      kind: "recording",
      title: `${name} recording${h.duration_minutes ? ` · ${h.duration_minutes} min` : ""}`,
      url: h.recording_url,
    });
  if (h.transcript_url)
    items.push({ kind: "transcript", title: `${name} transcript`, url: h.transcript_url });
  if (h.summary) items.push({ kind: "note", title: `${name} call summary`, summary: h.summary });
  if (!items.length)
    items.push({
      kind: "attendance",
      title: `${name}: call ended${h.duration_minutes ? ` after ${h.duration_minutes} min` : ""}`,
      summary: `Attendees: ${h.attendee_emails.join(", ")}`,
    });
  const { data: existing } = await admin
    .from("meeting_evidence")
    .select("kind, title")
    .eq("meeting_id", meetingId)
    .eq("source", source);
  const have = new Set((existing ?? []).map((x) => `${x.kind}:${x.title}`));
  const rows = items
    .filter((i) => !have.has(`${i.kind}:${i.title}`))
    .map((i) => ({
      meeting_id: meetingId,
      agency_id: integ.agency_id,
      kind: i.kind,
      title: i.title,
      url: i.url ?? null,
      summary: i.summary ?? null,
      source,
      captured_at: h.started_at,
    }));
  if (rows.length) await admin.from("meeting_evidence").insert(rows);
}

async function handleHeld(admin: Admin, integ: IntegrationRow, e: NormalizedEvent) {
  const h = e.held!;
  let meetingId: string | null = null;
  // Cal.com MEETING_ENDED carries the booking id: exact match first.
  if (e.booking?.external_id)
    meetingId =
      (await findMeetingByBooking(admin, integ.agency_id, integ.provider, e.booking.external_id))
        ?.id ?? null;
  if (!meetingId) {
    const t = Date.parse(h.started_at);
    const { data } = await admin
      .from("meetings")
      .select("id, scheduled_for, state, lead:leads(email)")
      .eq("agency_id", integ.agency_id)
      .gte("scheduled_for", new Date(t - 2 * 3600_000).toISOString())
      .lte("scheduled_for", new Date(t + 2 * 3600_000).toISOString());
    const candidates: MatchCandidate[] = (data ?? []).map((m) => ({
      id: m.id,
      scheduled_for: m.scheduled_for,
      state: m.state,
      lead_email: (m.lead as { email: string } | null)?.email ?? null,
    }));
    const r = matchHeldSignal(
      {
        started_at: h.started_at,
        attendee_emails: h.attendee_emails.length ? h.attendee_emails : [e.lead.email],
      },
      candidates,
    );
    if (r.kind === "ambiguous") {
      await addReview(
        admin,
        integ,
        "ambiguous_held",
        `${h.title || "Recorded call"}: more than one meeting matches`,
        e,
        { candidateIds: r.candidateIds },
      );
      return "review" as const;
    }
    if (r.kind === "none") {
      await addReview(
        admin,
        integ,
        "unmatched_held",
        `${h.title || "Recorded call"} with ${e.lead.email}: no matching meeting`,
        e,
      );
      return "review" as const;
    }
    meetingId = r.meetingId;
  }
  const { data: m } = await admin.from("meetings").select("state").eq("id", meetingId).single();
  if (m && (m.state === "booked" || m.state === "no_show")) {
    await transition(
      admin,
      meetingId,
      "held",
      { p_held_at: h.started_at, p_note: `Held signal from ${getAdapter(integ.provider)?.name}` },
      { provider: integ.provider, provider_event_id: e.provider_event_id },
    );
  }
  await attachEvidence(admin, integ, meetingId, e);
  return "ok" as const;
}

async function handleOne(
  admin: Admin,
  integ: IntegrationRow,
  e: NormalizedEvent,
): Promise<"ok" | "duplicate" | "review"> {
  const campaign = e.campaign ? await upsertCampaign(admin, integ, e.campaign) : null;
  const lead = await upsertLead(admin, integ, e, campaign?.client_id ?? null);
  const clientId = campaign?.client_id ?? lead.client_id ?? defaultClientId(integ.settings);

  // Idempotency: the (provider, provider_event_id) unique key. Side effects only run for the first delivery.
  const { data: inserted, error } = await admin
    .from("events")
    .upsert(
      {
        agency_id: integ.agency_id,
        client_id: clientId,
        campaign_id: campaign?.id ?? null,
        lead_id: lead.id,
        type: e.type,
        occurred_at: e.occurred_at,
        provider: e.provider,
        provider_event_id: e.provider_event_id,
        is_demo: integ.is_demo,
      },
      { onConflict: "provider,provider_event_id", ignoreDuplicates: true },
    )
    .select("id");
  if (error) throw new Error(`Couldn't save the event: ${error.message}`);
  if (!inserted?.length) return "duplicate";

  const b = e.booking;
  if (e.type === "meeting_held" && e.held) return handleHeld(admin, integ, e);
  if (!b) return "ok"; // sequencer signals (reply / interested / booked without a time) are recorded as events

  if (
    e.type === "meeting_booked" ||
    (e.type === "meeting_rescheduled" && !b.previous_external_id)
  ) {
    if (!clientId) {
      await addReview(admin, integ, "no_client", `Booking with ${e.lead.email} has no client`, e);
      return "review";
    }
    await createMeeting(admin, integ, e, clientId, lead.id, campaign?.id ?? null);
    return "ok";
  }
  if (e.type === "meeting_rescheduled") {
    const prev = await findMeetingByBooking(
      admin,
      integ.agency_id,
      integ.provider,
      b.previous_external_id!,
    );
    if (prev && prev.state === "booked") {
      const r = await transition(
        admin,
        prev.id,
        "rescheduled",
        { p_new_scheduled_for: b.start, p_note: "Rescheduled by the attendee" },
        { provider: integ.provider },
      );
      if (r?.new_meeting_id)
        await admin
          .from("meetings")
          .update({ external_booking_id: b.external_id })
          .eq("id", r.new_meeting_id);
      return "ok";
    }
    if (!(await findMeetingByBooking(admin, integ.agency_id, integ.provider, b.external_id))) {
      if (!clientId) {
        await addReview(admin, integ, "no_client", `Booking with ${e.lead.email} has no client`, e);
        return "review";
      }
      await createMeeting(admin, integ, e, clientId, lead.id, campaign?.id ?? null);
    }
    return "ok";
  }
  if (e.type === "meeting_cancelled") {
    const m = await findMeetingByBooking(admin, integ.agency_id, integ.provider, b.external_id);
    if (m?.state === "booked")
      await transition(
        admin,
        m.id,
        "cancelled",
        { p_note: b.cancel_reason || "Cancelled by the attendee" },
        { provider: integ.provider },
      );
  }
  return "ok";
}

export async function ingestEvents(
  admin: Admin,
  integ: IntegrationRow,
  input: NormalizedEventInput[],
): Promise<IngestResult> {
  const { valid, invalid } = normalize(input);
  const res: IngestResult = {
    processed: 0,
    duplicates: 0,
    review: 0,
    errors: invalid.map((i) => `Invalid event ${i}`),
  };
  for (const e of valid) {
    try {
      const r = await handleOne(admin, integ, e);
      if (r === "duplicate") res.duplicates++;
      else if (r === "review") res.review++;
      else res.processed++;
    } catch (err) {
      res.errors.push(err instanceof Error ? err.message : String(err));
    }
  }
  return res;
}

/** Parse + ingest one stored webhook delivery and record its outcome. */
export async function processDelivery(deliveryId: string, req: WebhookRequest) {
  const admin = createAdminClient();
  const { data: d } = await admin
    .from("webhook_deliveries")
    .select("id, integration_id, attempts")
    .eq("id", deliveryId)
    .single();
  if (!d?.integration_id) return;
  const { data: integ } = await admin
    .from("integrations")
    .select("id, agency_id, provider, label, status, settings, is_demo, consecutive_failures")
    .eq("id", d.integration_id)
    .single();
  if (!integ) return;
  const adapter = getAdapter(integ.provider)!;
  if (isTestBody(req.body)) {
    // "Send test event": proves the URL + signature work end to end without creating data.
    await admin
      .from("webhook_deliveries")
      .update({
        status: "processed",
        provider_event_id: "test",
        error: null,
        processed_at: new Date().toISOString(),
      })
      .eq("id", d.id);
    await recordSuccess(admin, integ);
    return;
  }
  try {
    const { credentials } =
      adapter.id === "fireflies" ? await loadSecrets(admin, integ.id) : { credentials: null };
    const events = await adapter.parseWebhook(req, { credentials: credentials ?? undefined });
    const r = await ingestEvents(admin, integ, events);
    const status =
      r.errors.length && !r.processed && !r.review
        ? "failed"
        : r.duplicates && !r.processed && !r.review
          ? "duplicate"
          : "processed";
    await admin
      .from("webhook_deliveries")
      .update({
        status,
        processed_at: new Date().toISOString(),
        provider_event_id:
          events
            .map((e) => e.provider_event_id)
            .join(",")
            .slice(0, 300) || null,
        error: r.errors.length
          ? r.errors.join("; ").slice(0, 1000)
          : events.length
            ? null
            : "Ignored: this event type isn't used by Heldproof.",
      })
      .eq("id", d.id);
    if (status === "failed") await recordFailure(admin, integ, r.errors[0] ?? "Processing failed");
    else await recordSuccess(admin, integ);
  } catch (err) {
    const msg =
      err instanceof ProviderError || err instanceof Error
        ? err.message
        : "Couldn't process this delivery.";
    await admin
      .from("webhook_deliveries")
      .update({
        status: "failed",
        error: msg.slice(0, 1000),
        processed_at: new Date().toISOString(),
      })
      .eq("id", d.id);
    await recordFailure(admin, integ, msg);
  }
}

// ─────────────────────────────────── Sync ─────────────────────────────────

export async function syncIntegration(
  integrationId: string,
): Promise<{ ok: boolean; message: string }> {
  const admin = createAdminClient();
  const { data: integ } = await admin
    .from("integrations")
    .select("id, agency_id, provider, label, status, settings, is_demo, consecutive_failures")
    .eq("id", integrationId)
    .single();
  if (!integ) return { ok: false, message: "Integration not found." };
  const adapter = getAdapter(integ.provider);
  if (integ.is_demo) {
    await recordSuccess(admin, integ, true);
    return {
      ok: true,
      message: "Demo integration: its data is simulated, so there's nothing to pull.",
    };
  }
  if (!adapter || adapter.auth !== "api_key" || !adapter.listCampaigns) {
    await recordSuccess(admin, integ, true);
    return { ok: true, message: "This tool pushes data to Heldproof; nothing to pull." };
  }
  const { credentials } = await loadSecrets(admin, integ.id);
  if (!credentials) {
    await recordFailure(
      admin,
      { ...integ, consecutive_failures: FAILURE_THRESHOLD - 1 },
      "No API key saved. Reconnect with a valid key.",
    );
    return { ok: false, message: "No API key saved." };
  }
  try {
    const campaigns = await adapter.listCampaigns({ credentials });
    if (campaigns.length) {
      const rows = campaigns
        .slice(0, 2000)
        .map((c) => ({
          agency_id: integ.agency_id,
          integration_id: integ.id,
          external_id: c.external_id,
          name: c.name.slice(0, 300),
          status: c.status ?? null,
        }));
      // Upsert updates name/status only; client mapping is preserved.
      const { error } = await admin
        .from("campaigns")
        .upsert(rows, { onConflict: "integration_id,external_id" });
      if (error) throw new Error(`Couldn't save campaigns: ${error.message}`);
    }
    let events = 0;
    if (adapter.syncEvents) {
      const { data: last } = await admin
        .from("integrations")
        .select("last_synced_at")
        .eq("id", integ.id)
        .single();
      const since = last?.last_synced_at
        ? new Date(Date.parse(last.last_synced_at) - 5 * 60_000)
        : undefined;
      const r = await ingestEvents(admin, integ, await adapter.syncEvents({ credentials, since }));
      events = r.processed;
    }
    await recordSuccess(admin, integ, true);
    return {
      ok: true,
      message: `Synced ${campaigns.length} campaign${campaigns.length === 1 ? "" : "s"}${events ? ` and ${events} events` : ""}.`,
    };
  } catch (err) {
    const pe = err instanceof ProviderError ? err : null;
    const message =
      pe?.status === 401 || pe?.status === 403
        ? `${adapter.name} rejected the API key. Paste a new key to reconnect.`
        : err instanceof Error
          ? err.message
          : "Sync failed.";
    // A rejected key is not transient: flag it immediately rather than after 3 attempts.
    await recordFailure(
      admin,
      pe && !pe.retryable ? { ...integ, consecutive_failures: FAILURE_THRESHOLD - 1 } : integ,
      message,
    );
    return { ok: false, message };
  }
}

/** Cron entry: every active API-key integration, spaced out to stay friendly to provider rate limits. */
export async function syncAll(opts: { spacingMs?: number; limit?: number } = {}) {
  const admin = createAdminClient();
  const { data } = await admin
    .from("integrations")
    .select("id, provider")
    .in("provider", ["smartlead", "instantly", "fireflies"])
    .neq("status", "disconnected")
    .eq("is_demo", false)
    .order("last_synced_at", { ascending: true, nullsFirst: true })
    .limit(opts.limit ?? 50);
  const results: { id: string; ok: boolean }[] = [];
  for (const [i, row] of (data ?? []).entries()) {
    if (i && opts.spacingMs) await new Promise((r) => setTimeout(r, opts.spacingMs));
    const r = await syncIntegration(row.id);
    results.push({ id: row.id, ok: r.ok });
  }
  return results;
}

// ───────────────────────────────── Review queue ───────────────────────────

/** Resolve a review item: attach a held signal to a chosen meeting, or create a booking for a chosen client. */
export async function resolveReviewItem(
  agencyId: string,
  itemId: string,
  userId: string,
  choice: { meetingId?: string; clientId?: string; dismiss?: boolean },
) {
  const admin = createAdminClient();
  const { data: item } = await admin
    .from("integration_review_items")
    .select("id, kind, details, integration_id, status")
    .eq("id", itemId)
    .eq("agency_id", agencyId)
    .maybeSingle();
  if (!item || item.status !== "open")
    return { ok: false as const, message: "This item was already handled." };
  const done = (meetingId: string | null, status: "resolved" | "dismissed" = "resolved") =>
    admin
      .from("integration_review_items")
      .update({
        status,
        resolved_meeting_id: meetingId,
        resolved_by: userId,
        resolved_at: new Date().toISOString(),
      })
      .eq("id", item.id);
  if (choice.dismiss) {
    await done(null, "dismissed");
    return { ok: true as const, message: "Dismissed" };
  }
  const { data: integ } = await admin
    .from("integrations")
    .select("id, agency_id, provider, label, status, settings, is_demo, consecutive_failures")
    .eq("id", item.integration_id!)
    .maybeSingle();
  const parsed = normalize([(item.details as { event: NormalizedEventInput }).event]).valid[0];
  if (!integ || !parsed)
    return { ok: false as const, message: "The original event can't be read any more." };

  if (item.kind === "no_client") {
    if (!choice.clientId) return { ok: false as const, message: "Choose a client." };
    const { data: client } = await admin
      .from("clients")
      .select("id")
      .eq("id", choice.clientId)
      .eq("agency_id", agencyId)
      .maybeSingle();
    if (!client) return { ok: false as const, message: "Client not found." };
    const lead = await upsertLead(admin, integ, parsed, client.id);
    const id = await createMeeting(admin, integ, parsed, client.id, lead.id, null);
    await done(id);
    return { ok: true as const, message: id ? "Meeting created" : "That meeting already exists" };
  }
  if (!choice.meetingId) return { ok: false as const, message: "Choose a meeting." };
  const { data: m } = await admin
    .from("meetings")
    .select("id, state")
    .eq("id", choice.meetingId)
    .eq("agency_id", agencyId)
    .maybeSingle();
  if (!m) return { ok: false as const, message: "Meeting not found." };
  try {
    if (m.state === "booked" || m.state === "no_show") {
      await transition(
        admin,
        m.id,
        "held",
        { p_held_at: parsed.held!.started_at, p_note: "Held signal matched by hand" },
        { provider: integ.provider, review_item_id: item.id, resolved_by: userId },
      );
    }
    await attachEvidence(admin, integ, m.id, parsed);
  } catch (err) {
    return {
      ok: false as const,
      message: err instanceof Error ? err.message : "Couldn't update the meeting.",
    };
  }
  await done(m.id);
  return { ok: true as const, message: "Meeting marked held with evidence" };
}
