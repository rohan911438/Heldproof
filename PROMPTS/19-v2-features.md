# 19 — v2 Features (after launch, driven by customer feedback)

Each item below becomes its own detailed prompt (same template) when it's time to build it. The order depends on what paying customers ask for most.

## 1. Retention Radar
- Client health score (0–100) per client, updated daily, from:
  - held meetings trend (4-week slope)
  - client qualified rate from verifications
  - client engagement: report opens, portal logins, verification response time
  - open disputes and not-qualified spikes
- Explainable: show **why** the score dropped ("held meetings −40% vs last month; client hasn't opened the last 2 reports").
- Alerts to the agency with a suggested action (AI-drafted check-in email, review campaign targeting).
- History chart per client; dashboard widget "At-risk clients".

## 2. More sending tools
- **HeyReach** (LinkedIn) and **EmailBison** adapters on the same adapter interface (prompt 09).
- Cross-channel attribution: the same lead touched on email and LinkedIn counts as one lead and one meeting.

## 3. Stripe invoicing for agencies
- The agency connects its own Stripe (Stripe Connect or API key).
- Send Heldproof invoices as Stripe invoices, with an evidence link in each line.
- Sync paid status back.

## 4. Custom domains for the portal (Scale)
- `portal.agency.com` via Cloudflare for SaaS (custom hostnames); check free/paid limits before building.
- Automatic TLS, a verification flow and DNS instructions.

## 5. CRM sync (v3)
- HubSpot / Salesforce: push verified meetings as activities or deals; pull opportunity stage and amount for pipeline and revenue attribution.

## 6. Public API + webhooks out (v3)
- API keys per agency, REST endpoints for meetings, clients and events; outgoing webhooks on meeting state change.

## 7. "Verified by Heldproof" badge program (v3)
- Agencies can publish verified stats (e.g. "214 client-verified meetings in 2026") on a public page or badge, as a growth loop.

## 8. Reply Desk add-on (service)
- AI-classified replies across tools, a human-review queue, suggested responses, and SLA tracking. Priced per client (~$299/mo). Validate demand before building.

## 9. Performance pricing
- Usage-based billing per verified meeting (~$3–5), metered from the ledger.
