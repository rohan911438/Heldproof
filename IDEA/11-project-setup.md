# 11 — Project Setup Details

**Product name:** Heldproof
**Status:** Building started 2026-11-28 (prompt 01 done).

## GitHub
- Repo: https://github.com/rohan911438/Heldproof.git

## Supabase
- Project URL: https://vfxjpgrfyapfgqdculbq.supabase.co
- Project ref: `vfxjpgrfyapfgqdculbq`
- Data API (REST): https://vfxjpgrfyapfgqdculbq.supabase.co/rest/v1/ (derived from the project URL, so the app doesn't need it separately)
- Publishable key: stored in `../.env.local` (safe for the browser, but kept out of git anyway)
- DB connection: `postgresql://postgres:[YOUR-DATABASE-PASSWORD]@db.vfxjpgrfyapfgqdculbq.supabase.co:5432/postgres`. The password is **not** saved anywhere; add it to `.env.local` yourself.

### Supabase CLI (no install needed; runs through npx, v3.4.0 confirmed working)
```bash
npx supabase login
npx supabase init
npx supabase link --project-ref vfxjpgrfyapfgqdculbq
```
`npx supabase login` opens a browser. Run it in your own terminal (cmd or PowerShell) in `C:\Users\dell\Desktop\SAAS`, or type `! npx supabase login` in the **Claude Code prompt** (the `!` prefix only works there, not in cmd).

## Local files
- `C:\Users\dell\Desktop\SAAS\.env.local`: environment variables (git-ignored)
- `C:\Users\dell\Desktop\SAAS\.gitignore`: keeps `.env.local`, `node_modules`, build output out of git

## Still missing before we start
- [ ] Database password → add to `.env.local` (don't share in chat)
- [x] Supabase secret key saved to `.env.local` (2026-11-28). ⚠️ It was shared in chat, so rotate it in Supabase before launch.
- [x] Gemini API key saved and verified (4 keys work; 1 used, 3 kept as spares)
- [x] Design taste: decided (IDEA/12-design-direction.md)
- [ ] Cal.com account
- [x] Supabase CLI: works via `npx supabase` (no global install needed)
- [x] `npx supabase login` done; CLI sees project "Heldproof" (status ACTIVE_HEALTHY, region ap-northeast-2 / Seoul, Postgres 17)
- [x] JWT signing key ID saved to `.env.local`
- [x] `npx supabase init` done; `link` waits for a working DB password
