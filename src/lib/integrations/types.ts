import { z } from "zod";

export const PROVIDERS = [
  "smartlead",
  "instantly",
  "calcom",
  "calendly",
  "fathom",
  "fireflies",
] as const;
export type ProviderId = (typeof PROVIDERS)[number];

export const EVENT_TYPES = [
  "sent",
  "opened",
  "clicked",
  "replied",
  "positive_reply",
  "negative_reply",
  "bounced",
  "unsubscribed",
  "meeting_booked",
  "meeting_rescheduled",
  "meeting_cancelled",
  "meeting_held",
] as const;

export const normalizedEventSchema = z.object({
  type: z.enum(EVENT_TYPES),
  occurred_at: z.iso.datetime({ offset: true }),
  provider: z.enum(PROVIDERS),
  provider_event_id: z.string().min(1).max(300),
  lead: z.object({
    email: z.email().transform((e) => e.toLowerCase()),
    name: z.string().max(200).nullish(),
    title: z.string().max(200).nullish(),
    company: z.string().max(200).nullish(),
  }),
  campaign: z
    .object({ external_id: z.string().max(200), name: z.string().max(300).nullish() })
    .nullish(),
  /** Booking details (meeting_booked / rescheduled / cancelled). */
  booking: z
    .object({
      external_id: z.string().min(1).max(300),
      start: z.iso.datetime({ offset: true }),
      end: z.iso.datetime({ offset: true }).nullish(),
      title: z.string().max(300).nullish(),
      previous_external_id: z.string().max(300).nullish(),
      cancel_reason: z.string().max(500).nullish(),
    })
    .nullish(),
  /** Held signal from a recorder (Fathom / Fireflies / Cal.com MEETING_ENDED). */
  held: z
    .object({
      started_at: z.iso.datetime({ offset: true }),
      duration_minutes: z.number().int().min(0).max(1000).nullish(),
      recording_url: z.url().nullish(),
      transcript_url: z.url().nullish(),
      summary: z.string().max(20_000).nullish(),
      attendee_emails: z.array(z.string()).max(100).default([]),
      title: z.string().max(300).nullish(),
    })
    .nullish(),
  raw: z.unknown().optional(),
});
export type NormalizedEvent = z.output<typeof normalizedEventSchema>;
export type NormalizedEventInput = z.input<typeof normalizedEventSchema>;

export type ExternalCampaign = { external_id: string; name: string; status?: string | null };

export type WebhookRequest = { headers: Headers; body: string };

export type AdapterCtx = { credentials: string; fetch?: typeof fetch; since?: Date };

export type Result =
  { ok: true; account?: string } | { ok: false; error: string; retryable?: boolean };

export interface ProviderAdapter {
  id: ProviderId;
  name: string;
  /** "api_key" providers sync by polling (and optional webhooks); "webhook" providers only push. */
  auth: "api_key" | "webhook";
  /** Whether the provider signs its webhooks (otherwise the secret URL token authenticates). */
  signsWebhooks: boolean;
  validateCredentials?(ctx: AdapterCtx): Promise<Result>;
  listCampaigns?(ctx: AdapterCtx): Promise<ExternalCampaign[]>;
  syncEvents?(ctx: AdapterCtx): Promise<NormalizedEventInput[]>;
  parseWebhook(req: WebhookRequest, ctx?: Partial<AdapterCtx>): Promise<NormalizedEventInput[]>;
  verifyWebhookSignature(req: WebhookRequest, secret: string): Promise<boolean>;
  /** A realistic sample payload for "Send test event". */
  testPayload?(): { headers: Record<string, string>; body: string };
}

export class ProviderError extends Error {
  constructor(
    message: string,
    public status?: number,
  ) {
    super(message);
  }
  get retryable() {
    return this.status === undefined || this.status === 429 || this.status >= 500;
  }
}

/** Parse each event; drop (and report) the invalid ones instead of failing the batch. */
export function normalize(events: NormalizedEventInput[]): {
  valid: NormalizedEvent[];
  invalid: string[];
} {
  const valid: NormalizedEvent[] = [];
  const invalid: string[] = [];
  for (const e of events) {
    const r = normalizedEventSchema.safeParse(e);
    if (r.success) valid.push(r.data);
    else
      invalid.push(
        `${e.provider_event_id ?? "?"}: ${r.error.issues[0]?.path.join(".")} ${r.error.issues[0]?.message}`,
      );
  }
  return { valid, invalid };
}
