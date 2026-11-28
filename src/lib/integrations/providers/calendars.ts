import { hmacHex, safeEqual } from "../crypto";
import type { NormalizedEventInput, ProviderAdapter, WebhookRequest } from "../types";

const iso = (v: unknown) =>
  typeof v === "string" || typeof v === "number"
    ? new Date(v).toISOString()
    : new Date().toISOString();
type Attendee = { email?: string; name?: string };

/** Cal.com: X-Cal-Signature-256 = HMAC-SHA256 hex of the raw body. MEETING_ENDED uses a flat payload. */
export const calcom: ProviderAdapter = {
  id: "calcom",
  name: "Cal.com",
  auth: "webhook",
  signsWebhooks: true,
  async verifyWebhookSignature(req, secret) {
    const sig = req.headers.get("x-cal-signature-256");
    return !!sig && safeEqual(sig.toLowerCase(), await hmacHex(secret, req.body));
  },
  async parseWebhook(req: WebhookRequest) {
    const body = JSON.parse(req.body) as Record<string, unknown>;
    const trigger = String(body.triggerEvent ?? "");
    const p = (body.payload && typeof body.payload === "object" ? body.payload : body) as Record<
      string,
      unknown
    >;
    const attendees = (Array.isArray(p.attendees) ? p.attendees : []) as Attendee[];
    const uid = String(p.uid ?? p.bookingId ?? "");
    const first = attendees.find((a) => a.email);
    if (!uid || !first?.email) return [];
    const lead = { email: first.email, name: first.name ?? null };
    const occurred = iso(body.createdAt ?? p.startTime);
    const booking = {
      external_id: uid,
      start: iso(p.startTime),
      end: p.endTime ? iso(p.endTime) : null,
      title: (p.title as string) ?? null,
    };
    switch (trigger) {
      case "BOOKING_CREATED":
        return [
          {
            type: "meeting_booked",
            occurred_at: occurred,
            provider: "calcom",
            provider_event_id: `calcom:created:${uid}`,
            lead,
            booking,
          },
        ];
      case "BOOKING_RESCHEDULED":
        return [
          {
            type: "meeting_rescheduled",
            occurred_at: occurred,
            provider: "calcom",
            provider_event_id: `calcom:rescheduled:${uid}`,
            lead,
            booking: {
              ...booking,
              previous_external_id:
                (p.rescheduleUid as string) ?? (p.fromReschedule as string) ?? null,
            },
          },
        ];
      case "BOOKING_CANCELLED":
        return [
          {
            type: "meeting_cancelled",
            occurred_at: occurred,
            provider: "calcom",
            provider_event_id: `calcom:cancelled:${uid}`,
            lead,
            booking: {
              ...booking,
              cancel_reason: (p.cancellationReason as string) || "Cancelled in Cal.com",
            },
          },
        ];
      case "MEETING_ENDED": {
        const start = booking.start;
        const mins = p.endTime
          ? Math.max(0, Math.round((Date.parse(iso(p.endTime)) - Date.parse(start)) / 60000))
          : null;
        return [
          {
            type: "meeting_held",
            occurred_at: iso(p.endTime ?? body.createdAt),
            provider: "calcom",
            provider_event_id: `calcom:ended:${uid}`,
            lead,
            booking,
            held: {
              started_at: start,
              duration_minutes: mins,
              attendee_emails: attendees.map((a) => a.email!).filter(Boolean),
              title: booking.title,
            },
          },
        ];
      }
      default:
        return [];
    }
  },
  testPayload() {
    const start = new Date(Date.now() + 2 * 86_400_000);
    start.setUTCMinutes(0, 0, 0);
    return {
      headers: {},
      body: JSON.stringify({
        triggerEvent: "BOOKING_CREATED",
        createdAt: new Date().toISOString(),
        payload: {
          uid: `test-${Date.now()}`,
          title: "Intro call (Heldproof test)",
          startTime: start.toISOString(),
          endTime: new Date(start.getTime() + 30 * 60000).toISOString(),
          attendees: [{ email: "test.lead@example.com", name: "Test Lead" }],
        },
      }),
    };
  },
};

/** Calendly v2: Calendly-Webhook-Signature "t=<ts>,v1=<hex>", HMAC-SHA256 of `${t}.${body}`. */
export const calendly: ProviderAdapter = {
  id: "calendly",
  name: "Calendly",
  auth: "webhook",
  signsWebhooks: true,
  async verifyWebhookSignature(req, secret) {
    const h = req.headers.get("calendly-webhook-signature");
    if (!h) return false;
    const parts = Object.fromEntries(h.split(",").map((kv) => kv.split("=") as [string, string]));
    if (!parts.t || !parts.v1) return false;
    if (Math.abs(Date.now() / 1000 - Number(parts.t)) > 300) return false;
    return safeEqual(parts.v1, await hmacHex(secret, `${parts.t}.${req.body}`));
  },
  async parseWebhook(req) {
    const body = JSON.parse(req.body) as {
      event?: string;
      created_at?: string;
      payload?: Record<string, unknown>;
    };
    const p = body.payload ?? {};
    const se = (p.scheduled_event ?? {}) as Record<string, unknown>;
    const uri = String(p.uri ?? "");
    const email = p.email as string | undefined;
    if (!uri || !email) return [];
    const lead = { email, name: (p.name as string) ?? null };
    const booking = {
      external_id: uri,
      start: iso(se.start_time),
      end: se.end_time ? iso(se.end_time) : null,
      title: (se.name as string) ?? null,
    };
    const occurred = iso(body.created_at);
    if (body.event === "invitee.created") {
      const old = p.old_invitee as string | undefined;
      return [
        old
          ? {
              type: "meeting_rescheduled",
              occurred_at: occurred,
              provider: "calendly",
              provider_event_id: `calendly:created:${uri}`,
              lead,
              booking: { ...booking, previous_external_id: old },
            }
          : {
              type: "meeting_booked",
              occurred_at: occurred,
              provider: "calendly",
              provider_event_id: `calendly:created:${uri}`,
              lead,
              booking,
            },
      ] satisfies NormalizedEventInput[];
    }
    if (body.event === "invitee.canceled") {
      // A reschedule fires canceled (rescheduled=true) + created(old_invitee); the created event handles it.
      if (p.rescheduled) return [];
      const c = (p.cancellation ?? {}) as { reason?: string };
      return [
        {
          type: "meeting_cancelled",
          occurred_at: occurred,
          provider: "calendly",
          provider_event_id: `calendly:canceled:${uri}`,
          lead,
          booking: { ...booking, cancel_reason: c.reason || "Cancelled in Calendly" },
        },
      ];
    }
    return [];
  },
  testPayload() {
    const start = new Date(Date.now() + 2 * 86_400_000);
    start.setUTCMinutes(30, 0, 0);
    const id = Date.now();
    return {
      headers: {},
      body: JSON.stringify({
        event: "invitee.created",
        created_at: new Date().toISOString(),
        payload: {
          uri: `https://api.calendly.com/scheduled_events/TEST/invitees/${id}`,
          email: "test.lead@example.com",
          name: "Test Lead",
          rescheduled: false,
          scheduled_event: {
            name: "Intro call (Heldproof test)",
            start_time: start.toISOString(),
            end_time: new Date(start.getTime() + 30 * 60000).toISOString(),
          },
        },
      }),
    };
  },
};
