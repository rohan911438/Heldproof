# 16 — Deploy and Monitoring

**Goal:** Heldproof runs in production on free infrastructure. We know about problems before customers do, and nothing is lost.
**Depends on:** 01–15. Needs: Cloudflare account, domain (~$10–15/yr).

## Build this
1. **Cloudflare Workers deploy** via `@opennextjs/cloudflare`:
   - `wrangler.jsonc` with production + preview environments.
   - Secrets set with `wrangler secret put` (never in the repo).
   - GitHub Actions: deploy on push to `main` after CI passes; preview deploys for PRs.
2. **Cron Triggers** (in `wrangler.jsonc`), each calling a secret-protected handler and logging to `job_runs`:
   - every 15 min: integration sync
   - hourly: auto-confirm meetings + verification reminders
   - Fridays (per agency timezone, checked hourly): weekly report drafts
   - daily: email queue flush, cleanup of expired tokens, Supabase keep-alive query (free projects pause after 7 days idle)
3. **Domain:** buy on Cloudflare Registrar; app at `app.<domain>`, marketing at `<domain>`, portal at `app.<domain>/p/...` (custom domains in v2). Set Supabase Auth redirect URLs and Resend DNS records.
4. **Sentry:** client + server errors, source maps uploaded in CI, PII scrubbing on, release tagging, and alerts to email.
5. **PostHog:** product analytics (sign up, connect tool, first verified meeting, invoice created, report sent), a funnel for onboarding, and no session recording on the portal by default (client privacy).
6. **UptimeRobot** (free): monitor `/api/health` (checks DB connectivity too), the portal and the verification route every 5 min; alert by email.
7. **Backups:** the Supabase free plan has no point-in-time recovery. Add a weekly `pg_dump` via GitHub Actions to a private storage location (encrypted), with a restore drill once before launch.
8. **Status page:** a simple free status page (UptimeRobot) linked in the footer.

## Rules
- Zero secrets in logs, Sentry events or analytics properties.
- Every cron handler is idempotent and safe to run twice.
- Rollback plan: re-deploy the previous version with one command, documented in `README.md`.

## Done when
- [ ] Production URL live on the custom domain with HTTPS
- [ ] A thrown test error shows in Sentry with a readable stack
- [ ] Cron jobs run and appear in `job_runs`
- [ ] Uptime alert fires when health is broken (tested)
- [ ] Backup created and restored into a scratch project successfully
