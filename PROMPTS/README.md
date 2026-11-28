# PROMPTS — Step-by-step build prompts for Heldproof

This folder breaks the whole Heldproof build into **ordered, self-contained prompts**.
Each prompt can be handed to Claude Code (or any coding agent) one at a time.

> **Status:** Written 2026-11-28. Nothing has been built yet.

## How to use
1. **Every new session:** paste or reference [00-master-context.md](00-master-context.md) first. It holds the product, the stack, the rules and the quality bar.
2. Run the prompts **in order**. Each one lists what it depends on.
3. Don't move on until the prompt's **"Done when"** checklist passes (tests green, works in the browser).
4. After each prompt: commit, push, and tick it off below.

## Build order

| # | Prompt | What it builds | Phase | Done |
|---|---|---|---|---|
| 00 | [Master context](00-master-context.md) | Read first, every session | — | — |
| 01 | [Project setup](01-project-setup.md) | Next.js + TS + Tailwind + Supabase link + git + CI | Foundation | [x] |
| 02 | [Database schema](02-database-schema.md) | All tables, enums, RLS, audit trail, migrations | Foundation | [ ] |
| 03 | [Auth and tenancy](03-auth-and-tenancy.md) | Sign up, login, agencies, roles, invites | Foundation | [ ] |
| 04 | [Design system](04-design-system.md) | Tokens, components, layouts, empty/loading/error states | Foundation | [ ] |
| 05 | [Demo-data mode](05-demo-data.md) | Realistic seed data, so the app works with no paid tools | Foundation | [ ] |
| 06 | [Meeting ledger](06-meeting-ledger.md) | The core: state machine, evidence, disputes, audit | Core MVP | [ ] |
| 07 | [Agency dashboard](07-agency-dashboard.md) | Clients, campaigns, meetings, overview metrics | Core MVP | [ ] |
| 08 | [Client portal](08-client-portal.md) | White-label portal + one-click "Qualified / Not qualified" | Core MVP | [ ] |
| 09 | [Integrations](09-integrations.md) | Smartlead, Instantly, Cal.com, Calendly, Fathom/Fireflies | Core MVP | [ ] |
| 10 | [AI weekly reports](10-ai-weekly-reports.md) | Gemini drafts → agency approves → email | Core MVP | [ ] |
| 11 | [Billing rules and invoices](11-billing-and-invoices.md) | Per-held / per-qualified / retainer, CSV + PDF export | Core MVP | [ ] |
| 12 | [Emails](12-emails.md) | Resend: verification, reports, invites, alerts | Core MVP | [ ] |
| 13 | [Onboarding](13-onboarding.md) | In-app checklist, first-run experience | Polish | [ ] |
| 14 | [Our subscriptions](14-subscriptions.md) | Free / Starter / Growth / Scale plans, limits | Launch | [ ] |
| 15 | [Testing and QA](15-testing-and-qa.md) | Unit, integration, E2E, manual QA script | Launch | [ ] |
| 16 | [Deploy and monitoring](16-deploy-and-monitoring.md) | Cloudflare Workers, Sentry, PostHog, uptime, backups | Launch | [ ] |
| 17 | [Landing page and legal](17-landing-and-legal.md) | Marketing site, pricing page, privacy, terms, DPA | Launch | [ ] |
| 18 | [Security and launch checklist](18-launch-checklist.md) | Key rotation, RLS audit, final go-live checks | Launch | [ ] |
| 19 | [v2 features](19-v2-features.md) | Retention Radar, HeyReach, EmailBison, Stripe invoicing, custom domains | After launch | [ ] |

## Before prompt 01 can run
Open items from [../IDEA/11-project-setup.md](../IDEA/11-project-setup.md):
- [x] **Design taste:** decided, see `IDEA/12-design-direction.md`
- [x] **Region:** Seoul kept for now (see NOTES.md)
- [ ] DB password (optional: migrations can be pasted into the SQL Editor instead)
- [ ] Cal.com account (needed by prompt 09)

## Rules for writing new prompts
If a feature isn't covered here, add a new file using the same template:
**Goal → Depends on → Context → Build this → Rules → Done when → Don't**.
