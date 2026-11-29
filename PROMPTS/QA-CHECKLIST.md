# QA checklist (run before each release)

Automated first: `npm run typecheck && npm run lint && npm test && npx playwright test --project=chromium`.
Then work through this list on the **production** URL. Tick each box, note anything odd with a screenshot.

## 1. Automated suites
- [ ] Unit tests green (ledger, billing, integrations, schedule, lifecycle, safety)
- [ ] DB tests green (`bash tests/db/run.sh`: RLS, ledger, undo, demo purge)
- [ ] E2E public suite green (pages, headers, auth guards, cron/webhook rejection)
- [ ] E2E signed-in suite green (all app pages, open-redirect guard, cross-tenant isolation)

## 2. Layout and themes
- [ ] Home, pricing, security, legal at **375 / 768 / 1440 px**, light and dark
- [ ] Dashboard, meetings, clients, billing, reports, integrations, settings at 375 / 1440 px
- [ ] Client portal and `/v/[token]` verification page at 375 px (most clients open these on phones)
- [ ] No horizontal scroll anywhere; long names and emails truncate cleanly

## 3. Keyboard and accessibility
- [ ] Tab through sign-in, mark a meeting held, create an invoice, verify a meeting: focus always visible, no traps
- [ ] Dialogs close with Esc and return focus to the trigger
- [ ] `Ctrl K` search opens and is usable without a mouse
- [ ] Screen reader (NVDA / VoiceOver) reads stat cards with their "?" definitions

## 4. Resilience
- [ ] Slow 3G (DevTools throttling) on the portal and verification pages: skeletons show, nothing jumps
- [ ] Kill the network mid-action (mark held, save client): friendly error, retry works, no partial data
- [ ] Double-click every submit button: no duplicate meetings, invoices, invites or comments
- [ ] Session expires mid-form (clear cookies in another tab): sign-in returns you to the page
- [ ] Browser back/forward on filtered meeting lists keeps the filters
- [ ] An unknown URL shows the branded 404; a foreign record shows "We couldn't find that"

## 5. Core flows (production, test agency)
- [ ] Sign up → create workspace → welcome questions → load demo data → dashboard numbers appear
- [ ] Connect an integration (or "Send test event") → delivery logged → no demo data created
- [ ] Meeting booked → mark held with evidence → verification email link → Qualified → payable
- [ ] Not qualified with reason → dispute → comment → resolve
- [ ] Friday report draft → edit → approve → visible in portal
- [ ] Month end → invoice → PDF and CSV → meetings marked invoiced → share link opens evidence page
- [ ] Invite a client user → portal shows only their client's data
- [ ] Hit a plan limit → upgrade prompt
- [ ] Unsubscribe link in a digest → confirm page → preference saved

## 6. Background jobs
- [ ] `POST /api/cron/hourly` with the secret returns 200; a row appears in `job_runs`
- [ ] Calling it twice at once: the second returns `skipped: already running`
- [ ] `/api/health` returns 200 with `region: icn1` and Supabase latency under ~100 ms

## 7. Security spot checks
- [ ] Response headers include CSP, HSTS, X-Frame-Options DENY, nosniff
- [ ] 15 wrong passwords in a row → "Too many attempts" (rate limit)
- [ ] `/login?next=//evil.example` while signed in stays on Heldproof
- [ ] A member (not admin) can't open billing settings or remove teammates

## Last full run
| Date | Who | Build | Result | Notes |
|---|---|---|---|---|
| 2026-11-29 | Claude (automated parts) | `main` | Sections 1 (unit + E2E), 6 (route auth), 7 (headers, redirect) pass locally | Manual sections 2–5 still to do by a person; DB-dependent checks wait on migrations 0007–0010 |
| 2026-11-29 | Claude (Playwright + Chrome) | `7d6251a`+ | 96 layout checks (public pages on prod at 375/768/1440, app + portal locally at 375/1440, light + dark): fixed mobile overflow on legal pages and settings; keyboard: focus ring, Ctrl K, Esc, focus return pass; prod hourly job HTTP 200 | Still for a person: screen reader pass, slow-network/offline actions, core flows on prod with a real test agency |
