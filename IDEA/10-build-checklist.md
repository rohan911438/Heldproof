# 10 — Build Checklist: What's Needed Before We Start

## Already ready on this machine ✅
- Node.js v24.16.0, npm 11.21.0, Git 2.56.0

## Phase 1 — Needed to START building (all free)

| # | Item | How to get it | What to share |
|---|---|---|---|
| 1 | **Product name** | Pick from the shortlist below | The name |
| 2 | **GitHub account + empty private repo** | github.com → New repository (private, no README) | Repo URL |
| 3 | **Supabase project** | supabase.com → New project (pick the region closest to most users; save the DB password) | Project URL, anon key, service-role key, DB connection string (put them in `.env.local` yourself; never paste secrets into chat) |
| 4 | **Google AI Studio key** (free Gemini, for AI reports) | aistudio.google.com → Get API key | Put in `.env.local` |
| 5 | **Design taste** | 2–3 apps whose look you like (e.g. Linear, Stripe, Vercel, Attio) + colour preference, light/dark | Links or names |
| 6 | **Cal.com account** (free; webhooks for "meeting booked") | cal.com sign-up | Just confirm you have it |

> **Smartlead / Instantly accounts are NOT needed at first.** We'll build a realistic **demo-data mode** so the whole app works and can be tested without paid tools. Real integrations plug in once you have API access (trial accounts or a friendly agency's keys).

## Phase 2 — Needed BEFORE LAUNCH

| # | Item | Cost | Notes |
|---|---|---|---|
| 7 | **Domain** | ~$10–15/year | Buy from Cloudflare Registrar once the name is final |
| 8 | **Cloudflare account** | Free | Hosting + DNS + cron |
| 9 | **Resend account** + domain verified | Free (100/day) | Login emails, verification emails, reports |
| 10 | **Smartlead and Instantly API keys** | Trial / friendly agency | Real integrations |
| 11 | **Fathom or Fireflies account** | Free tiers *(verify webhooks)* | "Meeting held" detection |
| 12 | **Calendly** | Webhooks may need a paid plan *(verify)* | Support it after Cal.com |
| 13 | **Stripe or Lemon Squeezy** | % per sale only | Our subscriptions |
| 14 | **Sentry + PostHog** | Free | Errors + analytics |
| 15 | **Legal pages** | Free generators, then a review later | Privacy policy, terms, DPA (we handle client data) |

## Quality bar: "it just works"
What we'll build in from day one so customers never hit a "dude, it's not working" moment:
- **Type-safe end to end** (TypeScript strict, validated inputs with Zod)
- **Automated tests**: unit tests for the meeting ledger rules, end-to-end tests (Playwright) for the key flows: sign up, connect, verify a meeting, invoice
- **Every integration is fault-tolerant**: retries, idempotent webhooks (no double-counted meetings), clear "connection broken, here's how to fix it" messages
- **Empty, loading and error states designed** for every screen, never a blank page or raw error
- **Demo-data mode**: new users see a working example instantly
- **Onboarding checklist** in-app: connect tool → map clients → invite client → first verified meeting
- **Error tracking + uptime monitoring** before the first real customer
- **Accessible, fast, mobile-friendly** client portal (clients will open it from email on phones)
- **Audit trail** on every meeting state change (it's evidence; it must be trustworthy)
- **Row-level security** in Postgres so one agency can never see another's data
