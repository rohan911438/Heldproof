# 01 — Project Setup

**Goal:** a clean, running Next.js app on our stack, linked to Supabase and GitHub, with checks that run on every commit.
**Depends on:** 00. The region decision should be made first (changing the Supabase project later means new keys).

## Build this
1. **Scaffold** in `C:\Users\dell\Desktop\SAAS` (keep the existing `IDEA/`, `PROMPTS/`, `.env.local`, `.gitignore`):
   - `create-next-app` with TypeScript, App Router, Tailwind, ESLint, `src/` directory, import alias `@/*`.
   - `tsconfig.json`: `strict: true`, `noUncheckedIndexedAccess: true`.
2. **Cloudflare adapter:** add `@opennextjs/cloudflare` and `wrangler`, plus `open-next.config.ts` and `wrangler.jsonc` (with the `nodejs_compat` flag). Scripts: `preview` (local Workers runtime) and `deploy`.
3. **Supabase:**
   - `npx supabase init`, then `npx supabase link --project-ref vfxjpgrfyapfgqdculbq`. If linking needs the DB password and it fails, **stop after one attempt** and continue without linking.
   - Add `@supabase/supabase-js` and `@supabase/ssr`.
   - Create `src/lib/supabase/server.ts` (cookies-based server client), `client.ts` (browser client) and `admin.ts` (secret-key client, `import "server-only"`).
   - Add `src/middleware.ts` to refresh the auth session.
4. **Env validation:** `src/lib/env.ts` with Zod (separate server and public schemas) and `.env.example` with names only.
5. **Tooling:**
   - Prettier + `prettier-plugin-tailwindcss`, ESLint (next + typescript-eslint strict).
   - Vitest + `@testing-library/react`, Playwright (Chromium only for now).
   - Scripts: `dev`, `build`, `typecheck`, `lint`, `format`, `test`, `test:e2e`, `db:types` (generate Supabase types into `src/lib/supabase/types.ts`).
6. **Base pages:** `/` placeholder and `/api/health` (returns `{ ok: true, version }`).
7. **Git:**
   - `git init`, `main` branch, remote `https://github.com/rohan911438/Heldproof.git`.
   - Confirm `.env.local` is ignored **before** the first commit (`git check-ignore .env.local`).
   - Add a short `README.md` (what it is, how to run, env var names).
8. **CI:** `.github/workflows/ci.yml` running install → typecheck → lint → unit tests → build on push and PR. No secrets are needed for these steps.

## Rules
- Exact pinned versions in `package.json`.
- Don't print `.env.local` contents at any point.

## Done when
- [ ] `npm run dev` serves the placeholder at localhost:3000
- [ ] `npm run preview` runs in the Workers runtime
- [ ] `/api/health` returns 200
- [ ] typecheck, lint and test all pass
- [ ] First commit pushed to GitHub, and CI is green
- [ ] `.env.local` is NOT in the repo (checked on GitHub)

## Don't
- Don't build any features yet.
- Don't add libraries not listed in 00 without noting why in `PROMPTS/NOTES.md`.
