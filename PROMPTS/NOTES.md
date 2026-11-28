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
