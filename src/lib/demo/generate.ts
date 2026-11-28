/**
 * Deterministic demo data generator (same seed → same data).
 * Pure: returns rows; inserting them is done by src/server/demo.ts.
 * Dates are relative to `now`, so the demo never looks stale.
 * Emails use the reserved .example TLD, so nothing can ever be sent to them.
 */
import { computeBillingStatus, type BillingModel, type MeetingState, type NotQualifiedReason } from "@/lib/ledger/transitions";

/* ── Seeded randomness ────────────────────────────────────────────────────── */
function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export type Rng = ReturnType<typeof makeRng>;
function makeRng(seed: number) {
  const next = mulberry32(seed);
  const rng = {
    next,
    int: (min: number, max: number) => Math.floor(next() * (max - min + 1)) + min,
    pick: <T>(arr: readonly T[]): T => arr[Math.floor(next() * arr.length)]!,
    chance: (p: number) => next() < p,
    uuid: () => {
      const h = Array.from({ length: 32 }, () => Math.floor(next() * 16).toString(16));
      h[12] = "4";
      h[16] = ((parseInt(h[16]!, 16) & 0x3) | 0x8).toString(16);
      const s = h.join("");
      return `${s.slice(0, 8)}-${s.slice(8, 12)}-${s.slice(12, 16)}-${s.slice(16, 20)}-${s.slice(20)}`;
    },
  };
  return rng;
}

/* ── Vocabulary (all fictional) ───────────────────────────────────────────── */
const FIRST = ["Maya", "Liam", "Priya", "Noah", "Elena", "Omar", "Sofia", "Ethan", "Aisha", "Lucas", "Hannah", "Mateo", "Chloe", "Arjun", "Zoe", "Daniel", "Leila", "Ravi", "Grace", "Jonas", "Ines", "Kai", "Nora", "Tariq", "Ava", "Felix", "Mei", "Samuel", "Yara", "Owen"];
const LAST = ["Patel", "Okafor", "Lindqvist", "Moreau", "Tanaka", "Haddad", "Novak", "Fischer", "Rossi", "Kowalski", "Ibrahim", "Silva", "Brennan", "Duarte", "Nakamura", "Osei", "Varga", "Keller", "Mendez", "Sato", "Abara", "Holm", "Quinn", "Reyes", "Byrne", "Larsen", "Chen", "Adeyemi", "Walsh", "Iqbal"];
const TITLES = ["VP Sales", "Head of Growth", "CTO", "Director of Operations", "Head of Marketing", "COO", "VP Engineering", "Revenue Operations Lead", "Head of People", "CFO", "Founder & CEO", "Director of IT", "Head of Procurement", "VP Customer Success"];
const COMPANY_A = ["Lumen", "Granite", "Harbor", "Vertex", "Copper", "Juniper", "Atlas", "Kestrel", "Orbit", "Willow", "Summit", "Pioneer", "Cascade", "Beacon", "Ember", "Meridian", "Sable", "Tidal", "Quarry", "Nimbus"];
const COMPANY_B = ["Labs", "Systems", "Health", "Freight", "Robotics", "Capital", "Retail", "Cloud", "Logistics", "Foods", "Energy", "Software", "Partners", "Networks", "Studios", "Analytics"];

type DemoClientSpec = {
  name: string;
  slug: string;
  website: string;
  model: BillingModel;
  price: number; // cents per meeting
  retainer: number; // cents
  campaigns: string[];
};

const CLIENTS: DemoClientSpec[] = [
  { name: "Brightwave Analytics", slug: "brightwave", website: "https://brightwave.example", model: "per_held", price: 25000, retainer: 0, campaigns: ["Brightwave · RevOps leaders US", "Brightwave · Series B SaaS", "Brightwave · Re-engage Q3"] },
  { name: "Northpeak Logistics", slug: "northpeak", website: "https://northpeak.example", model: "per_qualified", price: 40000, retainer: 0, campaigns: ["Northpeak · 3PL directors", "Northpeak · Ecommerce ops"] },
  { name: "Cobalt HR", slug: "cobalt-hr", website: "https://cobalthr.example", model: "retainer", price: 0, retainer: 300000, campaigns: ["Cobalt · HR heads 200-1000", "Cobalt · People ops EU"] },
  { name: "Fernway Security", slug: "fernway", website: "https://fernway.example", model: "hybrid", price: 30000, retainer: 150000, campaigns: ["Fernway · CISOs fintech", "Fernway · IT directors mid-market", "Fernway · LinkedIn warm follow-up"] },
];

const NQ_REASONS: NotQualifiedReason[] = ["wrong_persona", "wrong_company_size", "no_budget", "no_need", "existing_customer"];
const NQ_NOTES: Record<string, string> = {
  wrong_persona: "Junior marketing coordinator, not a decision maker.",
  wrong_company_size: "Only 12 employees, below our minimum.",
  no_budget: "Budget frozen until next fiscal year.",
  no_need: "Already happy with their current vendor.",
  existing_customer: "They're already in our pipeline from an inbound lead.",
};

/* ── Output types (insert-ready rows) ─────────────────────────────────────── */
export type DemoData = ReturnType<typeof generateDemoData>;

const DAY = 86_400_000;
const iso = (ms: number) => new Date(ms).toISOString();

export function generateDemoData(opts: { agencyId: string; ownerId: string; now?: Date; seed?: number }) {
  const rng = makeRng(opts.seed ?? 42);
  const now = (opts.now ?? new Date()).getTime();
  const { agencyId, ownerId } = opts;

  const clients: Record<string, unknown>[] = [];
  const billingRules: Record<string, unknown>[] = [];
  const integrations: Record<string, unknown>[] = [];
  const campaigns: Record<string, unknown>[] = [];
  const leads: Record<string, unknown>[] = [];
  const events: Record<string, unknown>[] = [];
  const meetings: Record<string, unknown>[] = [];
  const evidence: Record<string, unknown>[] = [];
  const meetingEvents: Record<string, unknown>[] = [];
  const disputes: Record<string, unknown>[] = [];
  const disputeComments: Record<string, unknown>[] = [];

  const smartlead = { id: rng.uuid(), agency_id: agencyId, provider: "demo", label: "Smartlead (demo)", status: "connected", credentials_hint: "••••demo", last_synced_at: iso(now - 7 * 60_000), is_demo: true };
  const instantly = { id: rng.uuid(), agency_id: agencyId, provider: "demo", label: "Instantly (demo)", status: "connected", credentials_hint: "••••demo", last_synced_at: iso(now - 11 * 60_000), is_demo: true };
  integrations.push(smartlead, instantly);

  const usedEmails = new Set<string>();
  let disputesLeft = 3;
  let eventSeq = 0;

  const clientMeta: { id: string; model: BillingModel; price: number; autoConfirmDays: number }[] = [];

  for (const spec of CLIENTS) {
    const clientId = rng.uuid();
    const autoConfirmDays = 3;
    clients.push({ id: clientId, agency_id: agencyId, name: spec.name, slug: spec.slug, website: spec.website, status: "active", auto_confirm_days: autoConfirmDays, is_demo: true, report_recipients: [`founder@${spec.slug}.example`] });
    billingRules.push({ id: rng.uuid(), client_id: clientId, model: spec.model, price_per_meeting_cents: spec.price, retainer_cents: spec.retainer, currency: "USD", effective_from: iso(now - 365 * DAY).slice(0, 10), created_by: ownerId });
    clientMeta.push({ id: clientId, model: spec.model, price: spec.price, autoConfirmDays });

    for (const campaignName of spec.campaigns) {
      const integration = rng.chance(0.55) ? smartlead : instantly;
      const campaignId = rng.uuid();
      const sent = rng.int(1800, 5200);
      const replied = Math.round(sent * (0.022 + rng.next() * 0.02));
      const positive = Math.round(replied * (0.3 + rng.next() * 0.12));
      campaigns.push({
        id: campaignId,
        agency_id: agencyId,
        client_id: clientId,
        integration_id: integration.id,
        external_id: `demo-${campaignId.slice(0, 8)}`,
        name: campaignName,
        status: rng.chance(0.85) ? "active" : "paused",
        stats: { sent, opened: Math.round(sent * (0.38 + rng.next() * 0.2)), replied, positive, bounced: Math.round(sent * 0.012) },
        is_demo: true,
      });

      // Leads that replied (we store reply-level detail; sends are aggregate stats).
      const leadCount = Math.min(replied, rng.int(40, 70));
      for (let i = 0; i < leadCount; i++) {
        const first = rng.pick(FIRST);
        const last = rng.pick(LAST);
        const company = `${rng.pick(COMPANY_A)} ${rng.pick(COMPANY_B)}`;
        const domain = `${company.toLowerCase().replace(/[^a-z]+/g, "")}.example`;
        let email = `${first.toLowerCase()}.${last.toLowerCase()}@${domain}`;
        if (usedEmails.has(email)) email = `${first.toLowerCase()}${rng.int(2, 99)}@${domain}`;
        if (usedEmails.has(email)) continue;
        usedEmails.add(email);
        const leadId = rng.uuid();
        const title = rng.pick(TITLES);
        leads.push({ id: leadId, agency_id: agencyId, client_id: clientId, email, full_name: `${first} ${last}`, title, company, company_domain: domain, linkedin_url: null, is_demo: true });

        const repliedAt = now - rng.int(2, 88) * DAY - rng.int(0, 23) * 3_600_000;
        const sentAt = repliedAt - rng.int(1, 9) * DAY;
        const ev = (type: string, at: number) =>
          events.push({ id: rng.uuid(), agency_id: agencyId, client_id: clientId, campaign_id: campaignId, lead_id: leadId, type, occurred_at: iso(at), provider: "demo", provider_event_id: `demo-${agencyId.slice(0, 8)}-${eventSeq++}`, is_demo: true });
        ev("sent", sentAt);
        if (rng.chance(0.8)) ev("opened", sentAt + rng.int(1, 30) * 3_600_000);
        ev("replied", repliedAt);
        const isPositive = rng.chance(0.42);
        if (!isPositive) continue;
        ev("positive_reply", repliedAt + 60_000);
        if (!rng.chance(0.58)) continue;

        // A meeting is booked a few days after the positive reply.
        const bookedAt = repliedAt + rng.int(1, 3) * 3_600_000;
        let scheduledFor = bookedAt + rng.int(2, 9) * DAY;
        scheduledFor = Math.floor(scheduledFor / 1_800_000) * 1_800_000; // round to :00/:30
        ev("meeting_booked", bookedAt);

        const meeting = buildMeeting({ rng, now, agencyId, ownerId, clientId, leadId, campaignId, bookedAt, scheduledFor, client: clientMeta.at(-1)!, leadName: `${first} ${last}`, canDispute: () => disputesLeft-- > 0 });
        meetings.push(...meeting.meetings);
        evidence.push(...meeting.evidence);
        meetingEvents.push(...meeting.meetingEvents);
        disputes.push(...meeting.disputes);
        disputeComments.push(...meeting.disputeComments);
        if (meeting.meetings.some((m) => m.state === "held" || m.state === "client_verified")) {
          ev("meeting_held", scheduledFor + 45 * 60_000);
        }
      }
    }
  }

  return { clients, billingRules, integrations, campaigns, leads, events, meetings, evidence, meetingEvents, disputes, disputeComments, clientMeta };
}

/* ── One meeting's lifecycle ──────────────────────────────────────────────── */
function buildMeeting(o: {
  rng: Rng;
  now: number;
  agencyId: string;
  ownerId: string;
  clientId: string;
  leadId: string;
  campaignId: string;
  bookedAt: number;
  scheduledFor: number;
  client: { model: BillingModel; price: number; autoConfirmDays: number };
  leadName: string;
  canDispute: () => boolean;
}) {
  const { rng, now, agencyId, ownerId } = o;
  const out = {
    meetings: [] as Record<string, unknown>[],
    evidence: [] as Record<string, unknown>[],
    meetingEvents: [] as Record<string, unknown>[],
    disputes: [] as Record<string, unknown>[],
    disputeComments: [] as Record<string, unknown>[],
  };
  const id = rng.uuid();
  const duration = rng.pick([30, 30, 45, 60]);
  const event = (action: string, at: number, from: MeetingState | null, to: MeetingState | null, actor: string, actorId: string | null, note?: string, metadata: Record<string, unknown> = {}) =>
    out.meetingEvents.push({ meeting_id: id, agency_id: agencyId, actor_type: actor, actor_id: actorId, action, from_state: from, to_state: to, note: note ?? null, metadata, created_at: iso(at) });

  event("created", o.bookedAt, null, "booked", "integration", null, undefined, { source: "demo" });

  let state: MeetingState = "booked";
  let heldAt: number | null = null;
  let verifiedAt: number | null = null;
  let verifiedVia: string | null = null;
  let nqReason: NotQualifiedReason | null = null;
  let nqNote: string | null = null;
  let cancelReason: string | null = null;
  const end = o.scheduledFor + duration * 60_000;

  if (end < now) {
    const roll = rng.next();
    if (roll < 0.06) {
      state = "cancelled";
      cancelReason = "Prospect cancelled: internal reorg.";
      event("transition", o.scheduledFor - 20 * 3_600_000, "booked", "cancelled", "integration", null, cancelReason);
    } else if (roll < 0.27) {
      state = "no_show";
      event("transition", end + 20 * 60_000, "booked", "no_show", "agency_user", ownerId, "Prospect didn't join after 15 minutes.");
    } else {
      state = "held";
      heldAt = o.scheduledFor + 2 * 60_000;
      event("transition", end + 15 * 60_000, "booked", "held", "integration", null, "Recording detected", { source: "fathom" });
      out.evidence.push(
        { id: rng.uuid(), meeting_id: id, agency_id: agencyId, kind: "recording", title: `Recording · ${duration} min`, url: `https://recordings.example/demo/${id.slice(0, 8)}`, summary: `${duration}-minute call. Both sides joined; next steps agreed.`, source: "fathom", captured_at: iso(end + 10 * 60_000), visible_to_client: true },
        { id: rng.uuid(), meeting_id: id, agency_id: agencyId, kind: "calendar_event", title: "Calendar invite accepted", url: null, summary: `Invite accepted by ${o.leadName}`, source: "calcom", captured_at: iso(o.bookedAt + 5 * 60_000), visible_to_client: true },
      );
      if (rng.chance(0.5)) {
        out.evidence.push({ id: rng.uuid(), meeting_id: id, agency_id: agencyId, kind: "transcript", title: "AI call summary", url: null, summary: rng.pick(["Discussed current tooling and a Q1 evaluation. Asked for a pricing proposal.", "Strong pain around manual reporting. Wants a follow-up with their ops lead.", "Interested, but timing is next quarter. Agreed to a technical deep-dive."]), source: "fathom", captured_at: iso(end + 12 * 60_000), visible_to_client: true });
      }

      const reviewDeadline = heldAt + o.client.autoConfirmDays * 86_400_000;
      if (reviewDeadline > now && rng.chance(0.75)) {
        // Recently held: still awaiting the client's review.
      } else {
        const r = rng.next();
        const reviewedAt = Math.min(now - 3_600_000, heldAt + rng.int(3, 40) * 3_600_000);
        if (r < 0.16) {
          state = "not_qualified";
          nqReason = rng.pick(NQ_REASONS);
          nqNote = NQ_NOTES[nqReason] ?? null;
          event("transition", reviewedAt, "held", "not_qualified", "client_user", null, nqNote ?? undefined, { reason: nqReason, verified_via: "email_link" });
        } else if (r < 0.3) {
          state = "client_verified";
          verifiedAt = heldAt + o.client.autoConfirmDays * 86_400_000;
          verifiedVia = "auto_confirm";
          event("transition", verifiedAt, "held", "client_verified", "system", null, `Auto-confirmed after ${o.client.autoConfirmDays} days without a response from the client`, { verified_via: "auto_confirm" });
        } else {
          state = "client_verified";
          verifiedAt = reviewedAt;
          verifiedVia = rng.chance(0.7) ? "email_link" : "portal";
          event("transition", verifiedAt, "held", "client_verified", "client_user", null, undefined, { verified_via: verifiedVia });
        }

        if (state === "client_verified" && o.canDispute()) {
          const openedAt = (verifiedAt ?? now) + 26 * 3_600_000;
          const note = "On reflection this contact had already left the company. Can we review?";
          event("transition", Math.min(openedAt, now - 600_000), "client_verified", "disputed", "client_user", null, note);
          out.disputes.push({ id: rng.uuid(), meeting_id: id, agency_id: agencyId, opened_by: null, opened_by_type: "client_user", status: "open", state_before: "client_verified", created_at: iso(Math.min(openedAt, now - 600_000)) });
          state = "disputed";
        }
      }
    }
  }

  const rule = o.client;
  let billing = computeBillingStatus(state, rule.model, "pending");
  out.meetings.push({
    id,
    agency_id: agencyId,
    client_id: o.clientId,
    lead_id: o.leadId,
    campaign_id: o.campaignId,
    state,
    title: `Intro call with ${o.leadName}`,
    scheduled_for: iso(o.scheduledFor),
    duration_minutes: duration,
    booked_at: iso(o.bookedAt),
    held_at: heldAt ? iso(heldAt) : null,
    verified_at: verifiedAt ? iso(verifiedAt) : null,
    verified_via: verifiedVia,
    not_qualified_reason: nqReason,
    not_qualified_note: nqNote,
    cancel_reason: cancelReason,
    source: "demo",
    billing_status: billing,
    amount_cents: billing === "payable" ? rule.price : null,
    currency: "USD",
    verification_requested_at: heldAt ? iso(heldAt + 20 * 60_000) : null,
    is_demo: true,
  });

  // Some no-shows get rescheduled into a new linked meeting.
  if (state === "no_show" && rng.chance(0.4)) {
    const newId = rng.uuid();
    const at = o.scheduledFor + rng.int(3, 8) * 86_400_000;
    const reAt = o.scheduledFor + 3 * 3_600_000;
    // Mark original as rescheduled.
    out.meetings[0]!.state = "rescheduled";
    billing = "not_billable";
    out.meetings[0]!.billing_status = billing;
    event("transition", Math.min(reAt, now - 60_000), "no_show", "rescheduled", "agency_user", ownerId, undefined, { new_meeting_id: newId });
    const future = at > now;
    out.meetings.push({
      id: newId,
      agency_id: agencyId,
      client_id: o.clientId,
      lead_id: o.leadId,
      campaign_id: o.campaignId,
      state: "booked",
      title: `Intro call with ${o.leadName} (rescheduled)`,
      scheduled_for: iso(future ? at : now + rng.int(1, 5) * 86_400_000),
      duration_minutes: duration,
      booked_at: iso(Math.min(reAt, now - 60_000)),
      rescheduled_from: id,
      source: "demo",
      billing_status: computeBillingStatus("booked", rule.model, "pending"),
      currency: "USD",
      is_demo: true,
    });
    out.meetingEvents.push({ meeting_id: newId, agency_id: agencyId, actor_type: "agency_user", actor_id: ownerId, action: "created", from_state: null, to_state: "booked", note: "Rescheduled from a no-show", metadata: { rescheduled_from: id }, created_at: iso(Math.min(reAt, now - 60_000)) });
  }

  return out;
}
