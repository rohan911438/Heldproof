# 13 — Onboarding and First-Run Experience

**Goal:** a new agency reaches its "aha" moment (a client verifies a real meeting) as fast as possible. Target: set up in under 15 minutes, first verified meeting within a week.
**Depends on:** 05–12.

## Build this
1. **Onboarding checklist** (dashboard card + sidebar progress ring), auto-ticking from real data:
   1. Create your agency ✓
   2. Explore demo data (optional)
   3. Connect a sending tool (Smartlead / Instantly)
   4. Connect a calendar (Cal.com / Calendly)
   5. Add your first client and map campaigns
   6. Set the client's billing rule
   7. Invite the client to their portal
   8. Get your first verified meeting 🎉
   Each step links straight to the right screen and shows how long it takes ("~2 min").
2. **Welcome flow** after agency creation: three short questions (how many clients, which tools, pricing model). Use the answers to pre-select integrations and the default billing model. Store them for us in PostHog.
3. **Contextual help:** an empty state on every screen explains what will appear there and what to do; small "?" tooltips on ledger terms (held, verified, payable).
4. **"Book a setup call"** link (Cal.com) visible during onboarding: founder-led setup within 24h, as promised in pricing.
5. **Celebrations:** a subtle confetti or toast on the first verified meeting and the first invoice.
6. **Lifecycle emails** (Heldproof-branded, max 4): day 0 welcome, day 1 if no tool connected, day 3 if no client invited, day 7 progress recap.

## Done when
- [ ] A fresh user can complete steps 1–7 with demo or real tools without asking for help (test with 2–3 people)
- [ ] Checklist states update automatically
- [ ] Playwright: full onboarding path to "client invited"

## Don't
- Don't block the app behind a forced wizard. The checklist guides, but users can skip.
