# 15 — Testing and QA

**Goal:** confidence that nothing important breaks: before launch, and on every change after.
**Depends on:** all MVP prompts (but tests are written alongside each prompt; this one fills gaps and adds the QA routine).

## Test layers
| Layer | Tool | What | Target |
|---|---|---|---|
| Unit | Vitest | ledger transitions, billing calc, metrics builder, number-guard, entitlements, matching, email cap | 100% on `lib/ledger`, `lib/billing`; ≥ 80% on the rest of `lib/` |
| Integration | Vitest + local Supabase (`npx supabase start`, needs Docker) or a dedicated test project | RLS policies, `transition_meeting` RPC, webhook ingestion idempotency | Every RLS rule has a passing and a failing case |
| E2E | Playwright | key user flows below | All green in CI before deploy |
| Visual / a11y | Playwright + axe | key pages in light/dark, desktop/mobile | No serious axe violations |

## Must-have E2E flows
1. Sign up → create agency → load demo data → dashboard shows numbers
2. Connect integration (mocked) → map campaign → client metrics update
3. Meeting booked (webhook) → mark held with evidence → verification email link → Qualified → payable
4. Not qualified with reason → dispute → resolve
5. Weekly report draft → edit → approve → visible in portal
6. Month end → invoice → PDF export → meetings `invoiced`
7. Invite client user → portal shows only their data
8. Hit plan limit → upgrade dialog
9. Security: user from agency A can't open agency B URLs or API routes

## Manual QA script (`PROMPTS/QA-CHECKLIST.md`, run before each release)
- Every page at 375px, 768px and 1440px, in light and dark
- Keyboard-only through the main flows
- Slow 3G throttling on the portal and verification pages
- Kill the network mid-action → friendly error + retry, no data loss
- Double-click every submit button → no duplicates
- Expired session mid-form → recover without losing input
- Browser back/forward on filtered lists keeps filters

## CI
- PR: typecheck, lint, unit, integration (if DB available), build, E2E against preview
- Main: all of the above → deploy (prompt 16)

## Done when
- [ ] All must-have flows automated and green
- [ ] QA checklist file exists and has been run once fully
- [ ] No known P0/P1 bugs open
