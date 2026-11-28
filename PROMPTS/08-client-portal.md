# 08 — Client Portal (white-label)

**Goal:** the agency's client opens a branded portal, mostly from an email on their phone, and in one tap confirms whether a meeting was qualified. They see proof of value without asking for it.
**Depends on:** 03, 04, 06.

## Build this
1. **Route:** `/p/[client-slug]`. Branded with the agency's logo, name and brand colour. A small "Verified with Heldproof" footer (hidden on Scale plan).
2. **Portal home:**
   - Headline stats for this month: meetings held, verified, qualified rate, and pipeline value (if the client enters deal value).
   - **"Awaiting your review"** card at the top, with a big Qualified ✓ / Not qualified ✗ for each held meeting.
   - Upcoming meetings (booked, with date and attendee).
   - Recent verified meetings, with evidence chips.
3. **Meeting detail (portal):** who (name, title, company, LinkedIn), when, evidence (recording link, summary), and the history. Buttons: Qualified / Not qualified (reason picker) / Dispute.
4. **One-click verification from email (no login):**
   - Signed, single-use, expiring (7 days) links in the verification email: `/v/[token]?a=qualified` or `?a=not_qualified`.
   - Qualified → instant confirmation page ("Thanks, marked as qualified"), with an undo option for 10 minutes.
   - Not qualified → a reason picker on the landing page (still no login needed).
   - The token is bound to the meeting and the client user, and its use is logged in the audit trail with IP and user agent.
5. **Reports tab:** all sent weekly reports, readable on mobile.
6. **Invoices tab:** invoices with each line linked to its meeting and evidence (read only).
7. **Portal users:** an approver can verify and dispute; a viewer can only read.

## Rules
- **Mobile first:** perfect at 375px, tap targets ≥ 44px, fast on 4G (aim for < 100 KB JS on the verification landing page).
- Simple language, with no agency jargon.
- The client only ever sees their own data (RLS plus server checks).
- No Heldproof upsell or marketing inside the portal.

## Done when
- [ ] Playwright (mobile viewport): open email link → Qualified → confirmation → meeting shows client_verified in agency app
- [ ] An expired or reused link shows a friendly page with "Log in to review"
- [ ] Viewer role can't verify
- [ ] Branding changes in agency settings show up in the portal immediately
- [ ] Lighthouse mobile performance and accessibility ≥ 90 on portal home

## Don't
- Don't require clients to create a password just to verify a meeting.
- Don't show other clients, the agency's internal notes or the agency's pricing rules.
