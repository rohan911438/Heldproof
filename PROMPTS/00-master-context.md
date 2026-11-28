# 00 — Master Context (read this first, every session)

> Paste this at the start of every build session, or say: "Read PROMPTS/00-master-context.md and follow it."

## What we're building
**Heldproof:** the proof layer for outbound agencies. Every meeting is verified by the client, and every invoice is backed by evidence, across any sending tool.

- **Who pays:** small and mid outbound / lead-gen agencies (3–20 clients), especially on pay-per-meeting or hybrid pricing.
- **Who else uses it:** the agency's clients (B2B companies). They log into a white-label portal and verify meetings.
- **What it sits on:** Smartlead, Instantly (MVP), then HeyReach and EmailBison (v2). We **never send email for the agency** and never replace their tool.
- **Core idea:** every meeting moves through `BOOKED → HELD → CLIENT_VERIFIED → PAYABLE → INVOICED`, with timestamps, evidence and an audit trail.

Full product detail lives in `IDEA/01-product.md`, pricing in `IDEA/04-pricing.md`.

## Tech stack (all free tier, fixed; don't swap without asking)
| Layer | Choice | Notes |
|---|---|---|
| Framework | **Next.js (App Router) + TypeScript strict** | Server Components by default; Server Actions for mutations |
| Hosting | **Cloudflare Workers via `@opennextjs/cloudflare`** | Not Vercel (Hobby plan forbids commercial use) |
| Database | **Supabase Postgres** | Migrations in `supabase/migrations/`, RLS on every table |
| Auth | **Supabase Auth** via `@supabase/ssr` | Email magic link + Google OAuth |
| Storage | Supabase Storage | Agency logos, evidence files, invoice PDFs |
| Jobs | Cloudflare Cron Triggers (+ Queues later) | Polling integrations, auto-confirm, weekly reports |
| Email | **Resend** + React Email | Free: 100/day, 3,000/month, so batch and be careful |
| AI | **Gemini (`gemini-2.5-flash`)** via one provider wrapper | Swap to Claude Haiku later by changing one file |
| Styling | Tailwind CSS + shadcn/ui (Radix) | Design tokens from prompt 04 |
| Validation | **Zod** everywhere input crosses a boundary | Forms, Server Actions, webhooks, API responses |
| Tests | **Vitest** (unit/integration), **Playwright** (E2E) | |
| Monitoring | Sentry, PostHog, UptimeRobot | Added in prompt 16 |
| Payments (ours) | Lemon Squeezy or Stripe | Decided in prompt 14 |

## Environment
- Env vars live in `.env.local` (git-ignored). **Never print, log, or commit secrets.** Never echo `DATABASE_URL`, `SUPABASE_SECRET_KEY` or `GEMINI_API_KEY`.
- Names in use: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY`, `DATABASE_URL`, `GEMINI_API_KEY`, `SUPABASE_JWT_KEY_ID`.
- Keep a `.env.example` with names only, no values.
- Validate env at startup with a Zod schema in `src/lib/env.ts`. Fail loudly with a clear message if something is missing.
- Supabase project ref: `vfxjpgrfyapfgqdculbq`. CLI runs as `npx supabase`.
- ⚠️ **Never retry DB logins in a loop.** Supabase bans the IP after repeated failures. Test a connection once; if it fails, stop and ask.
- If the DB password doesn't work, fall back to writing migration SQL files and asking the user to paste them into the Supabase SQL Editor.

## Folder structure (target)
```
src/
  app/
    (marketing)/          landing, pricing, legal
    (auth)/               login, signup, callback
    (app)/app/            agency app (dashboard, clients, meetings, reports, billing, settings)
    (portal)/p/[slug]/    client portal (white-label)
    api/
      webhooks/[provider]/ inbound webhooks
      cron/               cron handlers (secret-protected)
  components/ui/          design-system primitives
  components/             feature components
  lib/
    env.ts  supabase/  ledger/  integrations/  ai/  email/  billing/  validation/
  server/                 server-only queries and actions
supabase/migrations/      SQL migrations
tests/unit  tests/e2e
```

## Non-negotiable quality bar ("dude, it's not working" must never happen)
1. **TypeScript strict**, no `any`, no `@ts-ignore` without a comment explaining why.
2. **Zod-validate** every external input: forms, webhooks, API responses, URL params.
3. **Every screen has designed loading, empty and error states.** Never a blank page, a spinner forever, or a raw stack trace.
4. **Webhooks are idempotent:** store a provider event ID with a unique constraint, so the same event twice never double-counts a meeting.
5. **Integrations fail gracefully:** retries with backoff, a visible "connection broken, here's how to fix it" status, never silent failure.
6. **Audit trail:** every meeting state change writes an immutable `meeting_events` row (who, what, when, from → to, evidence).
7. **RLS on every table.** One agency can never read another agency's data, and a client user only sees their own client.
8. **Server-side authorization** in every Server Action and route handler, even though RLS exists.
9. **Mobile-friendly and accessible** (keyboard navigation, labels, contrast AA), especially the client portal.
10. **Tests:** ledger rules have unit tests; every key flow has a Playwright test.
11. **Small, reviewable commits.** Run `npm run typecheck && npm run lint && npm test` before each commit.
12. **Optimistic UI where safe**, toasts for success and failure, and confirm dialogs (in-app, not `window.confirm`) for destructive actions.

## Working rules for the agent
- Follow the prompt's scope. If something outside it is needed, note it in `PROMPTS/NOTES.md` instead of building it.
- Prefer boring, well-known libraries. Pin exact versions.
- When a decision isn't covered here, choose the simplest option and write the choice in `PROMPTS/NOTES.md`.
- End every prompt by running the app, checking the feature in the browser, and listing what was verified.
- Git commits end with the attribution line the harness provides.
