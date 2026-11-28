import {
  ProviderError,
  type AdapterCtx,
  type ExternalCampaign,
  type NormalizedEventInput,
  type ProviderAdapter,
} from "../types";

/** Backoff on 429/5xx (3 attempts). Never logs credentials. */
export async function providerFetch(
  ctx: AdapterCtx,
  url: string,
  init: RequestInit = {},
  attempts = 3,
): Promise<unknown> {
  const f = ctx.fetch ?? fetch;
  let last: ProviderError | null = null;
  for (let i = 0; i < attempts; i++) {
    let res: Response;
    try {
      res = await f(url, { ...init, signal: AbortSignal.timeout(20_000) });
    } catch {
      last = new ProviderError("Couldn't reach the provider (network error).");
      await sleep(i);
      continue;
    }
    if (res.ok) return res.json();
    last = new ProviderError(
      res.status === 401 || res.status === 403
        ? "The API key was rejected. It may have been revoked or changed."
        : `Provider returned ${res.status}.`,
      res.status,
    );
    if (!last.retryable) throw last;
    await sleep(i, res.headers.get("retry-after"));
  }
  throw last ?? new ProviderError("Provider error");
}
function sleep(attempt: number, retryAfter?: string | null) {
  const ms =
    retryAfter && !Number.isNaN(Number(retryAfter))
      ? Math.min(Number(retryAfter) * 1000, 10_000)
      : Math.min(500 * 2 ** attempt, 4000);
  return process.env.NODE_ENV === "test"
    ? Promise.resolve()
    : new Promise((r) => setTimeout(r, ms));
}

const toIso = (v: unknown) => {
  const d = v ? new Date(v as string) : new Date();
  return Number.isNaN(d.getTime()) ? new Date().toISOString() : d.toISOString();
};

async function validateVia(
  list: (ctx: AdapterCtx) => Promise<ExternalCampaign[]>,
  ctx: AdapterCtx,
) {
  try {
    const c = await list(ctx);
    return { ok: true as const, account: `${c.length} campaign${c.length === 1 ? "" : "s"}` };
  } catch (e) {
    const pe = e instanceof ProviderError ? e : new ProviderError(String(e));
    return { ok: false as const, error: pe.message, retryable: pe.retryable };
  }
}

/** Instantly API v2 (Bearer key). Webhooks are unsigned; the secret URL token authenticates them. */
export const instantly: ProviderAdapter = {
  id: "instantly",
  name: "Instantly",
  auth: "api_key",
  signsWebhooks: false,
  validateCredentials: (ctx) => validateVia(instantly.listCampaigns!, ctx),
  async listCampaigns(ctx) {
    const out: ExternalCampaign[] = [];
    let after: string | undefined;
    for (let page = 0; page < 20; page++) {
      const url = `https://api.instantly.ai/api/v2/campaigns?limit=100${after ? `&starting_after=${encodeURIComponent(after)}` : ""}`;
      const j = (await providerFetch(ctx, url, {
        headers: { authorization: `Bearer ${ctx.credentials}` },
      })) as {
        items?: { id: string; name: string; status?: number | string }[];
        next_starting_after?: string | null;
      };
      for (const c of j.items ?? [])
        out.push({
          external_id: String(c.id),
          name: c.name,
          status: c.status != null ? String(c.status) : null,
        });
      if (!j.next_starting_after || !j.items?.length) break;
      after = j.next_starting_after;
    }
    return out;
  },
  async verifyWebhookSignature() {
    return true;
  },
  async parseWebhook(req) {
    const b = JSON.parse(req.body) as Record<string, unknown>;
    const type = (
      {
        reply_received: "replied",
        lead_interested: "positive_reply",
        lead_not_interested: "negative_reply",
        lead_meeting_booked: "meeting_booked",
      } as const
    )[String(b.event_type) as "reply_received"];
    const email = b.lead_email as string | undefined;
    if (!type || !email) return [];
    const ts = toIso(b.timestamp);
    return [
      {
        type,
        occurred_at: ts,
        provider: "instantly",
        provider_event_id: `instantly:${b.event_type}:${b.campaign_id ?? ""}:${email.toLowerCase()}:${ts}`,
        lead: {
          email,
          name: [b.firstName, b.lastName].filter(Boolean).join(" ") || null,
          company: (b.companyName as string) ?? null,
        },
        campaign: b.campaign_id
          ? { external_id: String(b.campaign_id), name: (b.campaign_name as string) ?? null }
          : null,
      },
    ] satisfies NormalizedEventInput[];
  },
};

/** Smartlead API v1 (api_key query param). Webhook key names vary between docs, so both are accepted. */
export const smartlead: ProviderAdapter = {
  id: "smartlead",
  name: "Smartlead",
  auth: "api_key",
  signsWebhooks: false,
  validateCredentials: (ctx) => validateVia(smartlead.listCampaigns!, ctx),
  async listCampaigns(ctx) {
    const j = (await providerFetch(
      ctx,
      `https://server.smartlead.ai/api/v1/campaigns/?api_key=${encodeURIComponent(ctx.credentials)}`,
    )) as
      | { id: number | string; name: string; status?: string }[]
      | { data?: { id: number | string; name: string; status?: string }[] };
    const rows = Array.isArray(j) ? j : (j.data ?? []);
    return rows.map((c) => ({ external_id: String(c.id), name: c.name, status: c.status ?? null }));
  },
  async verifyWebhookSignature() {
    return true;
  },
  async parseWebhook(req) {
    const b = JSON.parse(req.body) as Record<string, unknown>;
    const kind = String(b.event_type ?? b.event ?? "").toUpperCase();
    const leadObj = (b.lead ?? {}) as {
      email?: string;
      first_name?: string;
      last_name?: string;
      company_name?: string;
    };
    const email = (b.lead_email ??
      b.sl_lead_email ??
      leadObj.email ??
      (kind.startsWith("EMAIL_REPL") ? b.to_email : undefined)) as string | undefined;
    if (!email) return [];
    let type: NormalizedEventInput["type"] | null = null;
    if (kind.startsWith("EMAIL_REPL")) type = "replied";
    else if (kind === "LEAD_CATEGORY_UPDATED") {
      const cat = String(
        (typeof b.category === "object" && b.category
          ? (b.category as { name?: string }).name
          : b.category) ??
          (b.lead_category as { new_name?: string })?.new_name ??
          "",
      ).toLowerCase();
      type = cat.includes("meeting")
        ? "meeting_booked"
        : cat.includes("not interested")
          ? "negative_reply"
          : cat.includes("interested")
            ? "positive_reply"
            : null;
    } else if (kind === "EMAIL_BOUNCE" || kind === "EMAIL_BOUNCED") type = "bounced";
    else if (kind.startsWith("LEAD_UNSUBSCRIBED")) type = "unsubscribed";
    if (!type) return [];
    const ts = toIso(b.time_replied ?? b.event_timestamp ?? b.timestamp);
    return [
      {
        type,
        occurred_at: ts,
        provider: "smartlead",
        provider_event_id: `smartlead:${kind}:${b.campaign_id ?? ""}:${email.toLowerCase()}:${ts}`,
        lead: {
          email,
          name: [leadObj.first_name, leadObj.last_name].filter(Boolean).join(" ") || null,
          company: leadObj.company_name ?? null,
        },
        campaign: b.campaign_id
          ? { external_id: String(b.campaign_id), name: (b.campaign_name as string) ?? null }
          : null,
      },
    ];
  },
};
