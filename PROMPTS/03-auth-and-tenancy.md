# 03 — Auth and Tenancy

**Goal:** people can sign up, create an agency, invite teammates and clients, and always land in the right place with the right permissions.
**Depends on:** 01, 02.

## Build this
1. **Auth methods:** email magic link (primary) and Google OAuth. Callback route at `/auth/callback`. Add a password option only if magic links prove unreliable.
2. **Sign-up flow:** sign up → "Create your agency" (name, slug auto-generated and editable, timezone auto-detected) → agency + owner membership created in one transaction → land on `/app` with the onboarding checklist.
3. **Routing guard (middleware + server checks):**
   - Not logged in → `/login?next=...`
   - Agency member → `/app`
   - Client-only user → `/p/[client-slug]`
   - A user who is in both → an account switcher in the user menu.
4. **Invites:**
   - Agency invites a teammate (role admin/member) or a client user (role viewer/approver) by email.
   - The token is random; only its hash is stored. It expires in 7 days and is single use.
   - Accept page: shows who invited you and to what, then sign in → membership created.
   - Resend and revoke invites from Settings → Team, or from a client's page.
5. **Settings → Team:** list members, change roles (owner/admin only), remove members, and transfer ownership (with in-app confirmation).
6. **Settings → Agency:** name, slug, logo upload (Supabase Storage, max 1 MB, png/svg/jpg), brand colour, timezone.
7. **Session handling:** refresh in middleware; sign out everywhere; graceful "your session expired" handling (no error page).
8. **Authorization helpers** in `src/server/auth.ts`: `requireUser()`, `requireAgencyRole(agencyId, minRole)`, `requireClientAccess(clientId)`. Every Server Action calls one of them first.

## UX details
- The login page has one email field with a "Send magic link" button, then a "Check your inbox" state with a resend timer (60 s).
- Show clear errors: expired link, invite already used, invite for a different email.
- Remember the last-used agency.

## Done when
- [ ] Playwright: sign up → create agency → see dashboard
- [ ] Playwright: invite client user → accept → sees only the portal for that client
- [ ] A member can't change roles; an admin can't remove the owner
- [ ] Visiting another agency's URL returns a friendly 404, not data

## Don't
- Don't use `window.confirm` or alerts.
- Don't expose whether an email is registered (no account-enumeration hints).
