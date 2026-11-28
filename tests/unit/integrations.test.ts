import { describe, expect, it, vi } from "vitest";
import { ADAPTERS, normalize } from "@/lib/integrations";
import { hint, verifyStandardWebhook } from "@/lib/integrations/crypto";
import {
  emailDomain,
  externalAttendees,
  matchHeldSignal,
  matchLead,
} from "@/lib/integrations/match";
import { isTestBody, signLikeProvider } from "@/lib/integrations/sign";

const SECRET = "test_signing_secret_0123456789abcdef";
const req = (body: unknown, headers: Record<string, string> = {}) => ({
  headers: new Headers(headers),
  body: typeof body === "string" ? body : JSON.stringify(body),
});

// Real-shaped fixtures (field names from provider docs, values invented; no secrets).
const calcomCreated = {
  triggerEvent: "BOOKING_CREATED",
  createdAt: "2026-11-20T10:00:00.000Z",
  payload: {
    uid: "bk_123",
    title: "Intro call",
    startTime: "2026-11-25T15:00:00.000Z",
    endTime: "2026-11-25T15:30:00.000Z",
    attendees: [{ email: "Ada@Analytical.co", name: "Ada Lovelace", timeZone: "Europe/London" }],
    organizer: { email: "sdr@agency.io", name: "SDR" },
  },
};
const calcomEnded = {
  triggerEvent: "MEETING_ENDED",
  uid: "bk_123",
  startTime: "2026-11-25T15:00:00.000Z",
  endTime: "2026-11-25T15:42:00.000Z",
  attendees: [{ email: "ada@analytical.co", name: "Ada" }],
};
const calendlyCreated = {
  event: "invitee.created",
  created_at: "2026-11-20T10:00:00.000000Z",
  payload: {
    uri: "https://api.calendly.com/scheduled_events/EV1/invitees/INV1",
    email: "grace@navy.mil",
    name: "Grace Hopper",
    rescheduled: false,
    old_invitee: null,
    scheduled_event: {
      name: "Discovery",
      start_time: "2026-11-26T16:00:00.000000Z",
      end_time: "2026-11-26T16:30:00.000000Z",
    },
  },
};
const fathomPayload = {
  title: "Discovery call",
  url: "https://fathom.video/calls/111",
  share_url: "https://fathom.video/share/abc",
  recording_id: 111,
  scheduled_start_time: "2026-11-25T15:00:00Z",
  recording_start_time: "2026-11-25T15:02:00Z",
  recording_end_time: "2026-11-25T15:40:00Z",
  calendar_invitees: [
    { name: "SDR", email: "sdr@agency.io", is_external: false },
    { name: "Ada Lovelace", email: "ada@analytical.co", is_external: true },
  ],
  default_summary: {
    template_name: "general",
    markdown_formatted: "## Summary\nDiscussed rollout.",
  },
};

describe("normalized events", () => {
  it("lowercases emails and rejects invalid events without failing the batch", () => {
    const { valid, invalid } = normalize([
      {
        type: "replied",
        occurred_at: "2026-11-20T10:00:00Z",
        provider: "instantly",
        provider_event_id: "a",
        lead: { email: "X@Y.com" },
      },
      {
        type: "replied",
        occurred_at: "not a date",
        provider: "instantly",
        provider_event_id: "b",
        lead: { email: "x@y.com" },
      },
    ]);
    expect(valid).toHaveLength(1);
    expect(valid[0]!.lead.email).toBe("x@y.com");
    expect(invalid[0]).toMatch(/^b:/);
  });
});

describe("Cal.com", () => {
  it("parses a booking with a stable event id (idempotent across retries)", async () => {
    const a = await ADAPTERS.calcom.parseWebhook(req(calcomCreated));
    const b = await ADAPTERS.calcom.parseWebhook(req(calcomCreated));
    expect(a).toEqual(b);
    expect(a[0]).toMatchObject({
      type: "meeting_booked",
      provider_event_id: "calcom:created:bk_123",
      booking: { external_id: "bk_123", start: "2026-11-25T15:00:00.000Z" },
    });
    expect(normalize(a).valid).toHaveLength(1);
  });
  it("parses the flat MEETING_ENDED payload as a held signal", async () => {
    const [e] = await ADAPTERS.calcom.parseWebhook(req(calcomEnded));
    expect(e).toMatchObject({
      type: "meeting_held",
      held: { duration_minutes: 42 },
      booking: { external_id: "bk_123" },
    });
  });
  it("verifies X-Cal-Signature-256 and rejects tampering", async () => {
    const body = JSON.stringify(calcomCreated);
    const headers = await signLikeProvider("calcom", SECRET, body);
    expect(await ADAPTERS.calcom.verifyWebhookSignature(req(body, headers), SECRET)).toBe(true);
    expect(
      await ADAPTERS.calcom.verifyWebhookSignature(
        req(body.replace("bk_123", "bk_999"), headers),
        SECRET,
      ),
    ).toBe(false);
    expect(await ADAPTERS.calcom.verifyWebhookSignature(req(body), SECRET)).toBe(false);
  });
});

describe("Calendly", () => {
  it("parses invitee.created and treats old_invitee as a reschedule", async () => {
    const [booked] = await ADAPTERS.calendly.parseWebhook(req(calendlyCreated));
    expect(booked).toMatchObject({ type: "meeting_booked", lead: { email: "grace@navy.mil" } });
    const [res] = await ADAPTERS.calendly.parseWebhook(
      req({
        ...calendlyCreated,
        payload: { ...calendlyCreated.payload, old_invitee: "https://api.calendly.com/x/OLD" },
      }),
    );
    expect(res).toMatchObject({
      type: "meeting_rescheduled",
      booking: { previous_external_id: "https://api.calendly.com/x/OLD" },
    });
  });
  it("ignores the cancel half of a reschedule, keeps real cancellations", async () => {
    const cancel = {
      event: "invitee.canceled",
      created_at: "2026-11-21T10:00:00Z",
      payload: { ...calendlyCreated.payload, rescheduled: true },
    };
    expect(await ADAPTERS.calendly.parseWebhook(req(cancel))).toEqual([]);
    const real = {
      ...cancel,
      payload: { ...cancel.payload, rescheduled: false, cancellation: { reason: "Conflict" } },
    };
    expect((await ADAPTERS.calendly.parseWebhook(req(real)))[0]).toMatchObject({
      type: "meeting_cancelled",
      booking: { cancel_reason: "Conflict" },
    });
  });
  it("verifies t=,v1= signatures and rejects stale timestamps", async () => {
    const body = JSON.stringify(calendlyCreated);
    expect(
      await ADAPTERS.calendly.verifyWebhookSignature(
        req(body, await signLikeProvider("calendly", SECRET, body)),
        SECRET,
      ),
    ).toBe(true);
    const stale = await signLikeProvider("calendly", SECRET, body, Date.now() - 3600_000);
    expect(await ADAPTERS.calendly.verifyWebhookSignature(req(body, stale), SECRET)).toBe(false);
  });
});

describe("Fathom", () => {
  it("uses the external invitee, share link and markdown summary", async () => {
    const [e] = await ADAPTERS.fathom.parseWebhook(req(fathomPayload));
    expect(e).toMatchObject({
      type: "meeting_held",
      provider_event_id: "fathom:111",
      lead: { email: "ada@analytical.co" },
      held: {
        started_at: "2026-11-25T15:02:00.000Z",
        duration_minutes: 38,
        recording_url: "https://fathom.video/share/abc",
        attendee_emails: ["ada@analytical.co"],
      },
    });
    expect(e!.held!.summary).toContain("Discussed rollout");
  });
  it("verifies Standard Webhooks signatures (whsec_ secrets too)", async () => {
    const body = JSON.stringify(fathomPayload);
    const whsec = `whsec_${btoa("a-32-byte-secret-for-fathom-tests!")}`;
    for (const secret of [SECRET, whsec]) {
      const h = await signLikeProvider("fathom", secret, body);
      expect(await ADAPTERS.fathom.verifyWebhookSignature(req(body, h), secret)).toBe(true);
      expect(
        await verifyStandardWebhook(new Headers(h), body, secret, 300, Date.now() + 3600_000),
      ).toBe(false);
    }
  });
});

describe("Fireflies", () => {
  it("fetches transcript details with the API key and builds a held signal", async () => {
    const fetchMock = vi.fn(async () =>
      Response.json({
        data: {
          transcript: {
            id: "ff1",
            title: "Demo",
            date: Date.parse("2026-11-25T15:00:00Z"),
            duration: 31.6,
            transcript_url: "https://app.fireflies.ai/view/ff1",
            meeting_attendees: [{ email: "ada@analytical.co", displayName: "Ada" }],
            summary: { overview: "Good call." },
          },
        },
      }),
    );
    const [e] = await ADAPTERS.fireflies.parseWebhook(
      req({ event: "meeting.transcribed", timestamp: 1, meeting_id: "ff1" }),
      { credentials: "ff_key", fetch: fetchMock as unknown as typeof fetch },
    );
    expect(e).toMatchObject({
      provider_event_id: "fireflies:ff1",
      held: { duration_minutes: 32, summary: "Good call." },
    });
    const init = (fetchMock.mock.calls[0] as unknown as [string, RequestInit])[1];
    expect((init.headers as Record<string, string>).authorization).toBe("Bearer ff_key");
  });
  it("verifies sha256= signatures; ignores unrelated events", async () => {
    const body = JSON.stringify({ event: "meeting.bot_joined", meeting_id: "x" });
    expect(
      await ADAPTERS.fireflies.verifyWebhookSignature(
        req(body, await signLikeProvider("fireflies", SECRET, body)),
        SECRET,
      ),
    ).toBe(true);
    expect(await ADAPTERS.fireflies.parseWebhook(req(body), {})).toEqual([]);
  });
});

describe("Instantly", () => {
  it("maps event types and builds deterministic ids", async () => {
    const p = {
      timestamp: "2026-11-20T10:00:00.000Z",
      event_type: "lead_interested",
      campaign_id: "c-1",
      campaign_name: "Q4 CFOs",
      lead_email: "CFO@Acme.com",
    };
    const [a] = await ADAPTERS.instantly.parseWebhook(req(p));
    const [b] = await ADAPTERS.instantly.parseWebhook(req(p));
    expect(a).toMatchObject({
      type: "positive_reply",
      campaign: { external_id: "c-1", name: "Q4 CFOs" },
    });
    expect(a!.provider_event_id).toBe(b!.provider_event_id);
    expect(
      await ADAPTERS.instantly.parseWebhook(req({ ...p, event_type: "email_sent_unknown" })),
    ).toEqual([]);
  });
  it("paginates campaigns and surfaces a revoked key", async () => {
    const pages = [
      { items: [{ id: "1", name: "A", status: 1 }], next_starting_after: "1" },
      { items: [{ id: "2", name: "B", status: 2 }], next_starting_after: null },
    ];
    let i = 0;
    const ok = vi.fn(async () => Response.json(pages[i++]));
    expect(
      await ADAPTERS.instantly.listCampaigns!({
        credentials: "k",
        fetch: ok as unknown as typeof fetch,
      }),
    ).toHaveLength(2);
    const revoked = vi.fn(async () => new Response("no", { status: 401 }));
    const v = await ADAPTERS.instantly.validateCredentials!({
      credentials: "k",
      fetch: revoked as unknown as typeof fetch,
    });
    expect(v).toMatchObject({ ok: false, retryable: false });
    expect(revoked).toHaveBeenCalledTimes(1); // no retries on 401
  });
  it("retries on 429 then succeeds", async () => {
    let n = 0;
    const f = vi.fn(async () =>
      n++ === 0
        ? new Response("slow down", { status: 429 })
        : Response.json({ items: [], next_starting_after: null }),
    );
    expect(
      await ADAPTERS.instantly.listCampaigns!({
        credentials: "k",
        fetch: f as unknown as typeof fetch,
      }),
    ).toEqual([]);
    expect(f).toHaveBeenCalledTimes(2);
  });
});

describe("Smartlead", () => {
  it("handles both documented key shapes for replies and categories", async () => {
    const [reply] = await ADAPTERS.smartlead.parseWebhook(
      req({
        event_type: "EMAIL_REPLY",
        campaign_id: 42,
        to_email: "lead@corp.com",
        time_replied: "2026-11-20T10:00:00Z",
      }),
    );
    expect(reply).toMatchObject({
      type: "replied",
      lead: { email: "lead@corp.com" },
      campaign: { external_id: "42" },
    });
    const [booked] = await ADAPTERS.smartlead.parseWebhook(
      req({
        event: "LEAD_CATEGORY_UPDATED",
        campaign_id: 42,
        lead_email: "lead@corp.com",
        category: "Meeting Booked",
      }),
    );
    expect(booked!.type).toBe("meeting_booked");
    const [notInt] = await ADAPTERS.smartlead.parseWebhook(
      req({
        event_type: "LEAD_CATEGORY_UPDATED",
        lead_email: "l@c.com",
        category: { name: "Not Interested" },
      }),
    );
    expect(notInt!.type).toBe("negative_reply");
  });
});

describe("matching", () => {
  const meetings = [
    {
      id: "m1",
      scheduled_for: "2026-11-25T15:00:00Z",
      state: "booked",
      lead_email: "ada@analytical.co",
    },
    {
      id: "m2",
      scheduled_for: "2026-11-25T20:00:00Z",
      state: "booked",
      lead_email: "ada@analytical.co",
    },
    {
      id: "m3",
      scheduled_for: "2026-11-25T15:30:00Z",
      state: "client_verified",
      lead_email: "bob@x.com",
    },
  ];
  it("matches by attendee email within ±2h", () => {
    expect(
      matchHeldSignal(
        { started_at: "2026-11-25T15:05:00Z", attendee_emails: ["ADA@analytical.co"] },
        meetings,
      ),
    ).toEqual({ kind: "match", meetingId: "m1" });
  });
  it("never guesses between two candidates", () => {
    const two = [
      ...meetings,
      {
        id: "m4",
        scheduled_for: "2026-11-25T16:00:00Z",
        state: "booked",
        lead_email: "ada@analytical.co",
      },
    ];
    expect(
      matchHeldSignal(
        { started_at: "2026-11-25T15:30:00Z", attendee_emails: ["ada@analytical.co"] },
        two,
      ),
    ).toEqual({ kind: "ambiguous", candidateIds: ["m1", "m4"] });
  });
  it("returns none outside the window or for meetings that can't move to held", () => {
    expect(
      matchHeldSignal(
        { started_at: "2026-11-25T17:30:00Z", attendee_emails: ["ada@analytical.co"] },
        meetings,
      ).kind,
    ).toBe("none");
    expect(
      matchHeldSignal(
        { started_at: "2026-11-25T15:30:00Z", attendee_emails: ["bob@x.com"] },
        meetings,
      ).kind,
    ).toBe("none");
  });
  it("matches leads by email, then name + company domain", () => {
    const leads = [
      {
        id: "l1",
        email: "ada@analytical.co",
        full_name: "Ada Lovelace",
        company_domain: "analytical.co",
      },
      { id: "l2", email: "grace@navy.mil", full_name: "Grace Hopper", company_domain: null },
    ];
    expect(matchLead({ email: "ADA@analytical.co" }, leads)).toBe("l1");
    expect(matchLead({ email: "a.lovelace@analytical.co", name: "ada lovelace" }, leads)).toBe(
      "l1",
    );
    expect(matchLead({ email: "ada@gmail.com", name: "Ada Lovelace" }, leads)).toBeNull();
    expect(emailDomain("x@gmail.com")).toBeNull();
    expect(externalAttendees(["A@x.com", "a@x.com", "sdr@agency.io"], ["sdr@agency.io"])).toEqual([
      "a@x.com",
    ]);
  });
});

describe("helpers", () => {
  it("only ever shows the last 4 characters of a key", () => {
    expect(hint("  sk_live_abcdefgh1234 ")).toBe("••••1234");
  });
  it("recognises test bodies", () => {
    expect(isTestBody(JSON.stringify({ heldproof_test: true }))).toBe(true);
    expect(isTestBody("{bad")).toBe(false);
  });
});
