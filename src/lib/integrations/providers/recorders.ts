import { hmacHex, safeEqual, verifyStandardWebhook } from "../crypto";
import {
  ProviderError,
  type AdapterCtx,
  type NormalizedEventInput,
  type ProviderAdapter,
} from "../types";

const iso = (v: unknown) => new Date(v as string).toISOString();
const isUrl = (v: unknown): v is string => typeof v === "string" && /^https?:\/\//.test(v);

/** Fathom "new meeting content ready" webhook (Standard Webhooks signature). */
export const fathom: ProviderAdapter = {
  id: "fathom",
  name: "Fathom",
  auth: "webhook",
  signsWebhooks: true,
  verifyWebhookSignature: (req, secret) => verifyStandardWebhook(req.headers, req.body, secret),
  async parseWebhook(req) {
    const b = JSON.parse(req.body) as Record<string, unknown>;
    const invitees = (Array.isArray(b.calendar_invitees) ? b.calendar_invitees : []) as {
      email?: string;
      name?: string;
      is_external?: boolean;
    }[];
    const external = invitees.filter((i) => i.email && i.is_external !== false);
    const first = external[0] ?? invitees.find((i) => i.email);
    const started = b.recording_start_time ?? b.scheduled_start_time;
    const id = String(b.recording_id ?? b.url ?? b.share_url ?? "");
    if (!first?.email || !started || !id) return [];
    const end = b.recording_end_time ? Date.parse(String(b.recording_end_time)) : null;
    const summary =
      (b.default_summary as { markdown_formatted?: string } | undefined)?.markdown_formatted ??
      null;
    return [
      {
        type: "meeting_held",
        occurred_at: iso(b.recording_end_time ?? started),
        provider: "fathom",
        provider_event_id: `fathom:${id}`,
        lead: { email: first.email, name: first.name ?? null },
        held: {
          started_at: iso(started),
          duration_minutes: end
            ? Math.max(0, Math.round((end - Date.parse(String(started))) / 60000))
            : null,
          recording_url: isUrl(b.share_url) ? b.share_url : isUrl(b.url) ? b.url : null,
          summary: summary?.slice(0, 20_000) ?? null,
          attendee_emails: external.map((i) => i.email!),
          title: (b.title as string) ?? (b.meeting_title as string) ?? null,
        },
      },
    ];
  },
};

/** Fireflies v2 webhook: X-Hub-Signature "sha256=<hex>"; details are fetched from the GraphQL API with the API key. */
const FF_QUERY = `query T($id: String!) { transcript(id: $id) { id title date duration transcript_url meeting_attendees { email displayName } summary { overview } } }`;

async function fetchFireflies(id: string, ctx: Partial<AdapterCtx>) {
  if (!ctx.credentials)
    throw new ProviderError(
      "Add your Fireflies API key so Heldproof can read meeting details.",
      401,
    );
  const res = await (ctx.fetch ?? fetch)("https://api.fireflies.ai/graphql", {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${ctx.credentials}` },
    body: JSON.stringify({ query: FF_QUERY, variables: { id } }),
    signal: AbortSignal.timeout(15_000),
  });
  if (!res.ok) throw new ProviderError(`Fireflies API returned ${res.status}`, res.status);
  const j = (await res.json()) as {
    data?: { transcript?: Record<string, unknown> };
    errors?: { message: string }[];
  };
  if (j.errors?.length) throw new ProviderError(`Fireflies: ${j.errors[0]!.message}`, 400);
  return j.data?.transcript ?? null;
}

export const fireflies: ProviderAdapter = {
  id: "fireflies",
  name: "Fireflies",
  auth: "api_key",
  signsWebhooks: true,
  async verifyWebhookSignature(req, secret) {
    const h = req.headers.get("x-hub-signature") ?? "";
    const sig = h.startsWith("sha256=") ? h.slice(7) : h;
    return !!sig && safeEqual(sig.toLowerCase(), await hmacHex(secret, req.body));
  },
  async validateCredentials(ctx) {
    const res = await (ctx.fetch ?? fetch)("https://api.fireflies.ai/graphql", {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${ctx.credentials}` },
      body: JSON.stringify({ query: "{ user { email } }" }),
      signal: AbortSignal.timeout(15_000),
    });
    if (res.status === 401 || res.status === 403)
      return { ok: false, error: "Fireflies rejected this API key." };
    if (!res.ok)
      return {
        ok: false,
        error: `Fireflies returned ${res.status}. Try again shortly.`,
        retryable: true,
      };
    const j = (await res.json()) as { data?: { user?: { email?: string } }; errors?: unknown[] };
    if (j.errors?.length || !j.data?.user)
      return { ok: false, error: "Fireflies rejected this API key." };
    return { ok: true, account: j.data.user.email };
  },
  async parseWebhook(req, ctx = {}) {
    const b = JSON.parse(req.body) as Record<string, unknown>;
    const event = String(b.event ?? b.eventType ?? "");
    if (!/transcri|summar/i.test(event)) return [];
    const id = String(b.meeting_id ?? b.meetingId ?? "");
    if (!id) return [];
    const t = await fetchFireflies(id, ctx);
    if (!t) return [];
    const attendees = (
      (t.meeting_attendees as { email?: string; displayName?: string }[]) ?? []
    ).filter((a) => a.email);
    if (!attendees.length || !t.date) return [];
    const start = new Date(Number(t.date)).toISOString();
    const out: NormalizedEventInput = {
      type: "meeting_held",
      occurred_at: start,
      provider: "fireflies",
      provider_event_id: `fireflies:${id}`,
      lead: { email: attendees[0]!.email!, name: attendees[0]!.displayName ?? null },
      held: {
        started_at: start,
        duration_minutes: typeof t.duration === "number" ? Math.round(t.duration) : null,
        transcript_url: isUrl(t.transcript_url) ? t.transcript_url : null,
        summary:
          ((t.summary as { overview?: string } | null)?.overview ?? null)?.slice(0, 20_000) ?? null,
        attendee_emails: attendees.map((a) => a.email!),
        title: (t.title as string) ?? null,
      },
    };
    return [out];
  },
};
