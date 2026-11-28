# 05 — Demo-Data Mode

**Goal:** a brand-new agency sees a fully working, realistic Heldproof within seconds, with no Smartlead, Instantly or calendar accounts. It's also how we develop and test without paid tools.
**Depends on:** 02, 03.

## Build this
1. **A seed generator** in `src/lib/demo/` (deterministic: the same seed gives the same data), producing for one agency:
   - 4 clients with realistic B2B names, logos (generated initials) and different billing rules (per held $250, per qualified $400, retainer $3,000, hybrid)
   - 2 demo integrations (`demo` provider, labelled "Smartlead (demo)" and "Instantly (demo)")
   - 8–12 campaigns spread across clients
   - ~600 leads with realistic names, titles (VP Sales, Head of Growth, CTO...) and companies
   - ~4,000 events over the last 90 days with believable funnel ratios: ~2–4% reply, ~30–40% of replies positive, ~25–35% of positives booking
   - ~80 meetings across **every** state, including reschedules, no-shows (~20–30%), disputes (2–3) and not-qualified with reasons
   - Evidence on held meetings (fake recording links, calendar events, transcript summaries)
   - Audit history for every meeting, consistent with its state
   - 2 past reports (one sent, one draft) and 1 past invoice
2. **"Explore with demo data"** button during onboarding and on empty dashboards. It loads the data into the current agency and tags every row as demo (`is_demo boolean` or a `demo` source).
3. **A clear banner** while demo data exists: "You're viewing demo data. [Connect your tools] [Remove demo data]".
4. **Remove demo data:** one click, in-app confirm, deletes only demo rows in one transaction.
5. **A demo event simulator** (dev and demo agencies only): a "Simulate activity" button that creates new replies, bookings and held meetings now, so the live flows (verification emails, portal updates) can be tested end to end.
6. **A dev CLI script:** `npm run demo:seed -- --agency <slug>` and `npm run demo:reset`.

## Rules
- Demo data must pass the same Zod schemas and ledger rules as real data. It's a real test of the system.
- Demo meetings never trigger real emails to fake addresses. Route them to the logged-in agency user or a log.
- Dates are always relative to "now", so the demo never looks stale.

## Done when
- [ ] New agency → "Explore with demo data" → dashboard full of believable numbers in under 3 seconds
- [ ] Every screen built later can be reviewed using demo data
- [ ] Remove demo data leaves a clean, empty agency
- [ ] Unit test: generated meetings all have valid state histories

## Don't
- Don't mix demo and real data without the tag.
- Don't use real company names or real people.
