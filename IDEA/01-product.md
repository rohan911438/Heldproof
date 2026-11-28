# 01 — The Product

## Problem
1. **Clients can't see value.** Agencies send activity stats (emails sent, open rates). Clients want proof of qualified meetings and pipeline. Value and delivery dissatisfaction tie as the #1 reason clients fire agencies.
2. **Meeting disputes.** In pay-per-meeting deals, agency and client argue over whether a meeting happened, whether it was qualified, and what's billable.
3. **Reporting eats time.** About 3–5 hours every Friday to build updates for 10 clients from 10 dashboards.
4. **Data is split across tools.** Smartlead, Instantly, HeyReach and EmailBison each report only on themselves.

## Solution
A neutral proof layer on top of any sending tool, with four modules.

### Module 1 — Unified data (table stakes)
- Connect Smartlead, Instantly, HeyReach, EmailBison by API key or webhook.
- Normalize events per client: sent, replied, positive reply, meeting booked.
- One dashboard per agency, one workspace per client.

### Module 2 — Verified Meeting Ledger (the core differentiator)
Every meeting moves through states with timestamps and evidence:

```
BOOKED ──► HELD ──► CLIENT-VERIFIED ──► PAYABLE ──► INVOICED
   │         │            │
   ▼         ▼            ▼
CANCELLED  NO-SHOW    NOT QUALIFIED (with reason)
RESCHEDULED (keeps original meeting ID)
```

- **Booked:** from Calendly, Cal.com, or a sending tool's "meeting booked" event.
- **Held:** from a meeting recorder (Fathom, Fireflies, tl;dv), Zoom/Google Meet attendance, or the client's calendar.
- **Client-verified:** the client clicks "Qualified" or "Not qualified" (with reason) in the portal or via a one-click email. Auto-confirms after X days if they don't respond.
- **Payable/invoiced:** rules per client (pay per held, per qualified, or retainer), then a Stripe invoice where each line links to its evidence.
- A dispute button per meeting with a comment thread.

### Module 3 — Client portal + AI weekly report
- White-label portal (agency logo, custom domain on higher tiers).
- Live view: meetings verified, pipeline, campaign highlights.
- **AI-written weekly narrative**: what worked, what we're fixing, what's next. Agency reviews, then sends by email or Slack.

### Module 4 — Retention Radar
Client health score per account, using:
- Held meetings trending down
- Low "qualified" rate from client verifications
- Client not opening reports or logging into the portal
- Disputes opened

Sends an alert to the agency with a suggested action.

### Add-on — Reply Desk (service, optional)
Human-reviewed AI reply handling across all tools for agencies without an assistant. Priced per client.

## MVP scope (build in ~4–6 weeks)
Keep it narrow. Must have:
- [ ] Integrations: **Smartlead + Instantly** (most common), **Calendly + Cal.com**
- [ ] Meeting ledger: booked → held (manual mark + Fathom/Fireflies webhook) → client-verified → payable
- [ ] Client portal with one-click "Qualified / Not qualified"
- [ ] Weekly AI report (draft → agency approves → email)
- [ ] Simple per-client billing rules + CSV/PDF invoice export (Stripe invoicing in v2)

Not in MVP: HeyReach, EmailBison, Retention Radar, custom domains, Reply Desk, API.

## v2 / v3 roadmap
- v2: HeyReach + EmailBison, Stripe invoicing, Retention Radar, custom domains
- v3: HubSpot/Salesforce sync (opportunity → revenue attribution), public API, "Verified by" badge program, Reply Desk add-on

## Core user flows
1. **Agency onboarding (target: under 15 minutes, or founder does it in 24h):** sign up → paste API keys → map campaigns to clients → connect Calendly → invite client.
2. **Client verification:** meeting held → client gets email "Was this meeting with Jane (VP Sales, Acme) qualified?" → one click → ledger updates.
3. **Month end:** agency opens Billing → sees payable meetings per client with evidence → exports or sends invoice.
4. **Friday:** AI drafts the weekly reports for all clients → agency edits → sends in bulk.

## Suggested tech stack
Zero-budget version with free limits: see [09-free-stack.md](09-free-stack.md).
- Next.js (App Router) + TypeScript on Cloudflare Workers (free plan allows commercial use; Vercel's free plan doesn't)
- Supabase Postgres for the event and ledger store
- Supabase Auth with org and role support (agency vs client users)
- Cloudflare Cron Triggers / Queues for webhook ingestion and API polling
- Stripe or a merchant of record (Lemon Squeezy / Paddle) for our own subscriptions; Stripe for agency invoicing later
- LLM (free Gemini/Groq to prototype, Claude Haiku later) for weekly narratives and reply classification
- Resend for verification and report emails

## Data model (first draft)
- `Agency` → has many `Client`
- `Integration` (tool, credentials, agency)
- `Campaign` (source tool, external id, client)
- `Event` (type, campaign, lead, timestamp, raw payload)
- `Meeting` (lead, client, state, booked_at, held_at, verified_by, verified_at, evidence[], billing_status)
- `BillingRule` (client, model: per_held | per_qualified | retainer, price)
- `Report` (client, period, ai_draft, final, sent_at)
