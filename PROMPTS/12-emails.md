# 12 — Emails (Resend + React Email)

**Goal:** every email Heldproof sends is short, branded correctly, works on mobile, lands in the inbox, and stays within the free limits.
**Depends on:** 03. Can start early and grow with each feature.

## Emails to build
| Email | To | Trigger | Branding |
|---|---|---|---|
| Magic link / login | any user | sign in | Heldproof |
| Agency team invite | teammate | invite | Heldproof |
| Client portal invite | client user | invite | **Agency** |
| **Meeting verification request** | client approver | meeting → held | **Agency** |
| Verification reminder | client approver | half of auto-confirm window | **Agency** |
| Weekly report | client recipients | report sent | **Agency** |
| Dispute opened / comment | other party | dispute activity | Agency to client / Heldproof to agency |
| Integration broken | agency admins | 3 failures | Heldproof |
| Weekly digest for agency | agency owner | Monday | Heldproof |
| Trial ending / payment failed | agency owner | billing | Heldproof |

## Verification email (most important)
- Subject: "Was your meeting with Jane Doe (VP Sales, Acme) qualified?"
- Body: who, when, one line of evidence ("Recorded via Fathom, 32 min"), and two big buttons: **✓ Qualified** and **✗ Not qualified**. Links per prompt 08.
- Footer: "If we don't hear back within 3 days, this meeting will be confirmed automatically."
- Batch: if a client has several meetings held on the same day, send one email listing them all, each with its own buttons.

## Build this
1. `src/lib/email/` with a `send()` wrapper: Zod-validated props, Resend API, retry on 5xx, log to an `email_log` table (to, template, status, provider id). No body content in logs.
2. React Email templates with shared layout components (agency-branded and Heldproof-branded variants), plain-text versions and dark-mode-safe colours.
3. **Dev preview:** `npm run email:dev`, plus a dev-only `/app/dev/emails` page.
4. **Free tier guard (100/day, 3,000/month):** count sends per day; queue anything over the limit for the next day and alert us at 80%. Prioritise: login > verification > reports > digests.
5. **Unsubscribe / preferences** for non-transactional emails (digests, reports CC), with a per-user preferences page.
6. **Sending domain:** set up once a domain is bought (SPF, DKIM, DMARC via Resend). Until then use the Resend test domain in development only.

## Done when
- [ ] Every template renders in the preview in light and dark, desktop and mobile
- [ ] Verification email → button click → meeting verified (E2E with a mocked mailbox or Resend test mode)
- [ ] Daily cap logic unit-tested
- [ ] Demo agencies never email fake addresses

## Don't
- Don't use images for key content (many clients block images).
- Don't send marketing emails from the transactional domain or flow.
