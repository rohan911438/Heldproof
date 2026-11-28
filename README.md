# Heldproof

The proof layer for outbound agencies. Every meeting is verified by the client, and every invoice is backed by evidence, across any sending tool.

> Status: in development. Product docs are in [`IDEA/`](IDEA/README.md), the build plan is in [`PROMPTS/`](PROMPTS/README.md) and decisions are logged in [`PROMPTS/NOTES.md`](PROMPTS/NOTES.md).

## Stack
Next.js 16 (App Router, TypeScript strict), Supabase (Postgres + RLS, Auth, Storage), Tailwind CSS v4, Zod, Vitest and Playwright. Hosted on Vercel; fully self-hostable with Docker.

## Getting started
```bash
npm install
cp .env.example .env.local   # then fill in the values
npm run dev                  # http://localhost:3000
```

## Scripts
| Command | What it does |
|---|---|
| `npm run dev` | Local dev server |
| `npm run typecheck` | TypeScript check |
| `npm run lint` | ESLint |
| `npm test` | Unit tests (Vitest) |
| `npm run test:e2e` | End-to-end tests (Playwright) |
| `npm run db:types` / `db:types:local` | Generate Supabase TypeScript types (remote / local devdb) |
| `npm run db:bundle` | Bundle all migrations into `supabase/setup-all.sql` |

## Database
Migrations live in [`supabase/migrations/`](supabase/migrations). Run new ones in order in the Supabase SQL Editor (each is safe to re-run), then regenerate types. The database is in **ap-northeast-2 (Seoul)**; keep compute close to it.

## Deploy

### Vercel (current)
Pushing to `main` deploys automatically. Functions are pinned to `icn1` (Seoul) in [`vercel.json`](vercel.json), measured at ~30 ms per Supabase call versus ~650 ms from the default US region. Env vars are managed with `vercel env`.

**Rollback:** `vercel rollback` (or promote the previous deployment in the dashboard). For a code-level revert: `git revert <sha> && git push`.

### Docker (self-hosted)
```bash
cp .env.example .env.production          # fill in server secrets
docker compose --env-file .env.production up -d --build
```
- `web`: the Next.js standalone server on port 3000, non-root, with a health check on `/api/health`.
- `scheduler`: runs the background jobs (below) on their full schedule.
- Public values (`NEXT_PUBLIC_*`) are build args; secrets are runtime env only and never baked into the image.

**Rollback:** tag images per release (`docker tag heldproof:latest heldproof:<sha>`), then `docker compose up -d` with the previous tag.

## Background jobs
`/api/cron/{job}` with `Authorization: Bearer $CRON_SECRET`. Every job takes a database lease (`claim_job`), records itself in `job_runs` and is idempotent, so several schedulers can safely point at the same deployment.

| Job | Does | Docker | Vercel setup |
|---|---|---|---|
| `sync` | Polls connected tools (webhooks are the primary path) | every 15 min | included in `hourly` |
| `hourly` | Auto-confirms meetings past the client's window, sends reminders, drafts Friday reports (agency timezone, from 14:00), auto-sends clean drafts when enabled, then syncs | hourly | GitHub Actions ([`cron.yml`](.github/workflows/cron.yml)), needs repo secrets `APP_URL` and `CRON_SECRET` |
| `daily` | Flushes the email queue, cleans expired tokens, old webhook payloads (30 d) and job history (90 d) | daily | Vercel Cron ([`vercel.json`](vercel.json)) |

Run one by hand: `curl -X POST -H "Authorization: Bearer $CRON_SECRET" https://<host>/api/cron/hourly`.

## Monitoring
`GET /api/health` returns `200` with the serving region and Supabase latency, or `503` if Supabase is unreachable. Point an uptime monitor at it.

## Environment variables
See [`.env.example`](.env.example). Never commit `.env.local` or `.env.production`.
