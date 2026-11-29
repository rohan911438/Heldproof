# Build Notes and Decisions

Decisions made during the build that aren't covered in the prompts. Newest first.

## 2026-11-28 — Prompt 01 (project setup)
- **Next.js 16.4.6** (App Router, React 19.3). In Next 16, `middleware.ts` is renamed to **`proxy.ts`** and always runs on the Node.js runtime. Bundled docs: `node_modules/next/dist/docs/`.
- **Cache Components turned OFF** (`cacheComponents: false`). OpenNext for Cloudflare doesn't fully support them yet ([opennextjs-cloudflare#1318](https://github.com/opennextjs/opennextjs-cloudflare/pull/1318)). Re-enable when supported.
- **Proxy on Cloudflare:** Node-runtime proxy is marked *experimental* by OpenNext. Tested in the local Workers runtime (`wrangler dev`) and it works. **Fallback if it breaks in production:** remove `src/proxy.ts` and rely on the browser Supabase client's auto-refresh (it writes the session cookies), plus session refresh inside Server Actions and route handlers.
- **No R2 incremental cache and no Cloudflare Images binding.** Both need a billing method; the app is mostly dynamic anyway. `images.unoptimized = true`.
- **Windows:** OpenNext warns it isn't fully compatible with Windows. Local builds work; **production deploys run from GitHub Actions (Linux)**, never from this laptop.
- ⚠️ **A local `opennextjs-cloudflare build` bundles `.env.local` values into `.open-next/worker.js` and `.wrangler/`.** Both are git-ignored. Never upload a locally built bundle; deploy from CI using `wrangler secret put` secrets.
- **Supabase:** `supabase init` done (`supabase/config.jsonc`). **`link` skipped:** it needs the DB password, which is currently rejected. Migrations will go via the SQL Editor or after a password reset (one login attempt only).
- **Region:** kept Seoul for now (user didn't choose). Moving to US East later means new project ref and keys.
- **npm 11 install-scripts:** approved `esbuild` and `workerd` (both needed by wrangler/OpenNext).
- `@types/node` pinned to 24 (matches local Node v24 and CI).
- Vite resolves tsconfig paths natively (`resolve.tsconfigPaths`), so the `vite-tsconfig-paths` plugin isn't needed.
- Playwright: Chromium desktop + Pixel 7 mobile; test timeout 60 s, because the first dev compile is slow locally.

## 2026-11-29 · Performance pass
- **Region:** Supabase lives in ap-northeast-2 (Seoul). Vercel functions are pinned to `icn1` in `vercel.json`, measured via `/api/health` (iad1 ≈ 650 ms per Supabase call, bom1 ≈ 180, sin1 ≈ 125, icn1 ≈ 30). Self-hosted Docker deployments should run in or near Seoul too, or move the database.
- **Loading UI:** `loading.tsx` in every /app section and the portal, so navigation paints a skeleton immediately while the server streams.
- **DB:** migration 0009 adds indexes for hot reads (deliveries by agency/time, meetings by campaign/invoice, sent-email count) and for cascading FKs (agency purge). **Needs running on remote** along with 0007/0008.
- **Concurrency:** the email queue claims rows (`queued → sending`) before sending, so overlapping cron runs can't double-send. Bulk transitions use a bounded pool (`mapPool`, 6 in flight) over the row-locking `transition_meeting` RPC. Verification tokens are batch-inserted.
- **Security fix found on the way:** `/login` and `/signup` redirected signed-in users to a raw `?next=`. All post-auth redirects now go through `safeNext` (blocks `//host`, `/\host`, absolute URLs, control chars).

## Final audit — 2026-11-29

**Security**
- Every server action checks auth (`requireAgency` / `requirePortal` + approver role / rate-limited token flows); every API route checks a session, cron secret, webhook token or share token (`/api/health` is public by design).
- Cross-tenant E2E: foreign client/report/invoice/integration/portal URLs render not-found; invoice files refuse.
- Only `dangerouslySetInnerHTML` is the static theme script; report email HTML escapes input.
- Uploads: evidence extension allowlist with server-decided content type; SVG logos with script/handlers rejected.
- CSV exports (admin-only, RLS) neutralise formula injection and never include invoice share tokens.

**Accessibility**: axe WCAG 2 A/AA + best practice on 13 pages × light/dark → 0 violations.

**Ops**: Docker image builds (312 MB), non-root, healthcheck healthy; compose config valid.

**Tests**: 107 unit, DB suite, 26 E2E (public + signed-in) — see `QA-CHECKLIST.md`.

**Done 2026-11-29 (by Claude, at the owner's request)**
- Migrations 0007–0010 applied to production in one transaction (verified: tables + RPCs present).
- GitHub secrets `APP_URL` and `CRON_SECRET` set; hourly workflow dispatched → HTTP 200, ok.
- Supabase Auth site URL = https://heldproof.vercel.app; redirects: https://heldproof.vercel.app/** and http://localhost:3000/**.
- Layout + keyboard QA (see QA-CHECKLIST run log).

**Still with the owner**
1. Vercel 2FA (needs your authenticator app).
2. Rotate keys that were pasted in chat (Supabase secret key, Gemini key), then update Vercel env + .env.local.
3. Screen-reader pass, slow-network checks and core flows on production with a real test agency.
