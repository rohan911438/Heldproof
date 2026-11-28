# 14 — Our Subscriptions (how Heldproof gets paid)

**Goal:** agencies can upgrade, downgrade and cancel themselves, and plan limits are enforced kindly (never by breaking their data).
**Depends on:** 03, 07.

## Plans (from IDEA/04-pricing.md)
| Plan | Price | Clients | Key features |
|---|---|---|---|
| Free | $0 | 1 | Cross-tool dashboard, 1 AI report/month |
| Starter | $79/mo | 5 | Client portal, AI weekly reports, booked/held tracking |
| Growth ⭐ | $199/mo | 20 | + Verified ledger, client verification, invoicing (+ Retention Radar in v2) |
| Scale | $399/mo | Unlimited | + Custom domain, API, remove Heldproof footer, priority support |
| Performance | ~$3–5 per verified meeting | Any | Usage-based alternative (build after first customers ask) |

- Annual = 2 months free.
- **Risk reversal:** free until value. A 14-day Growth trial, no card required. Founder-led setup.

## Build this
1. **Provider decision:** Lemon Squeezy or Paddle (merchant of record: handles global sales tax/VAT, simpler from India) vs Stripe. Recommend a merchant of record unless the user decides otherwise. Record the choice in `PROMPTS/NOTES.md`.
2. **Entitlements module** `src/lib/billing/plans.ts`: one source of truth for features and limits per plan, and `can(agency, feature)` / `limit(agency, key)` used everywhere (server and UI).
3. **Checkout:** hosted checkout links → webhook updates `agencies.plan`, `plan_status`, `current_period_end`. Webhooks are idempotent and signature-verified.
4. **Settings → Billing:** current plan, usage (clients used of limit), invoices, upgrade/downgrade, cancel (with a short exit survey), and a link to the provider's customer portal.
5. **Gentle limits:**
   - At the client limit: the "Add client" button shows an upgrade dialog; existing data is untouched.
   - Locked features show a preview + "Available on Growth".
   - Payment failed → 7-day grace period with a banner, then read-only mode (never delete data).
   - Trial ended → drops to Free; extra clients become read-only, not deleted.
6. **Internal admin view** (only for us, by email allowlist): agencies, plans, MRR, trial status.

## Done when
- [ ] Test-mode checkout → plan updates within seconds
- [ ] Cancel → access until period end → Free
- [ ] Limits enforced on the server (not just hidden buttons)
- [ ] Unit tests for the entitlements module

## Don't
- Don't hard-code plan checks across the codebase. Always go through the entitlements module.
- Don't ever delete customer data because of billing status.
