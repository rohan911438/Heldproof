# 18 — Security and Launch Checklist

**Goal:** a final pass so the first real agency has a smooth, safe experience.
**Depends on:** everything above.

## Secrets (must do: some were shared in chat during setup)
- [ ] Rotate the **Supabase secret key** and update Cloudflare secrets
- [ ] Reset the **Supabase DB password**
- [ ] Regenerate the **Gemini API key(s)**; delete unused spares
- [ ] Generate a fresh credential-encryption key for production (different from dev)
- [ ] Confirm `.env.local` never appeared in git history (`git log --all -- .env.local` is empty)
- [ ] Enable 2FA on GitHub, Supabase, Cloudflare, Resend and the payment provider

## Security review
- [ ] RLS audit: every table has RLS on (query `pg_tables` + `pg_policies`); run the cross-tenant test suite
- [ ] Every Server Action and route handler checks auth server-side
- [ ] Webhook signatures verified for every provider
- [ ] Rate limits on login, magic link, verification links and webhooks
- [ ] Security headers (CSP, HSTS, X-Frame-Options except where the portal needs embedding, Referrer-Policy)
- [ ] File uploads: type and size checks, private buckets, signed URLs only
- [ ] Dependency audit (`npm audit`), no critical issues
- [ ] Run `/security-review` on the codebase

## Product readiness
- [ ] Full QA checklist (prompt 15) passed on production
- [ ] Onboarding tested by 2–3 people who've never seen it
- [ ] Error, empty and loading states reviewed on every screen
- [ ] Support channel live (email + in-app link)
- [ ] Data export (CSV of meetings, events, invoices) and account deletion work
- [ ] Supabase free plan limits checked (500 MB DB, keep-alive cron running)
- [ ] Resend domain verified, test emails land in Gmail and Outlook inboxes (not spam)

## Launch
- [ ] First 3–5 agencies from the validation plan (IDEA/07) onboarded personally
- [ ] PostHog funnel watched daily for week 1
- [ ] A feedback loop: an in-app "Send feedback" button that goes to us
