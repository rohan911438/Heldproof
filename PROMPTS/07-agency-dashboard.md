# 07 — Agency Dashboard, Clients and Campaigns

**Goal:** an agency owner opens Heldproof on Monday morning and knows in 10 seconds how every client is doing and what needs attention.
**Depends on:** 04, 05, 06.

## Build this
1. **Dashboard (`/app`):**
   - **Top stats** (selectable period: 7 / 30 / 90 days, compared with the previous period): meetings booked, held, show rate, client-verified rate, payable amount, disputes open.
   - **"Needs your attention" list** (the most important widget): meetings missing evidence, meetings held >24h ago not yet marked, verifications awaiting the client, open disputes, broken integrations, report drafts ready.
   - **Per-client table:** client, booked, held, verified, show rate, qualified rate, payable this month, health dot (simple rules for now; Retention Radar comes in v2).
   - **Funnel chart:** sent → replied → positive → booked → held → verified, with the drop-off between each step.
2. **Clients (`/app/clients`):**
   - List with the same metrics. Create client (name, website, logo, billing rule, auto-confirm days).
   - **Client detail page:** tabs for Overview, Meetings, Campaigns, Reports, Billing, Portal users, Settings.
   - Archive client (keeps history).
3. **Campaigns (`/app/campaigns`):**
   - All campaigns from all integrations, with source tool, client mapping and stats.
   - **Mapping UI:** unmapped campaigns are highlighted; assign to a client by dropdown or bulk assign. Suggest a client by name similarity.
4. **Global search (⌘K):** jump to client, meeting (by lead name or company), campaign or report.
5. **Notifications bell:** dispute opened, client verified/rejected, integration error, report ready.

## Rules
- Fast: server-render the first view, keep queries indexed, and keep the dashboard under 1 s on demo data.
- Charts: one simple, light library (e.g. Recharts), following the token colours, readable in dark mode, with tabular numbers.
- Every number is clickable and leads to the filtered list behind it ("12 held" → meetings list filtered to held).

## Done when
- [ ] Dashboard renders correctly with demo data and with zero data (designed empty state)
- [ ] Clicking any metric opens the matching filtered list
- [ ] Campaign mapping works and immediately updates client metrics
- [ ] Playwright: create client → map campaign → client metrics update

## Don't
- Don't show vanity metrics (opens) prominently. Lead with held and verified.
