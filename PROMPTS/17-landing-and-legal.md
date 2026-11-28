# 17 — Landing Page, Pricing Page and Legal

**Goal:** a fast, clear marketing site that converts outbound agency owners, plus the legal pages needed to handle client data.
**Depends on:** 04, 14. Copy comes from `IDEA/02-usp-and-positioning.md`, `IDEA/04-pricing.md`, `IDEA/06-objections-and-risks.md`.

## Pages
1. **Home:**
   - Hero: "Every meeting verified. Every invoice backed by proof." Subhead: works on top of Smartlead, Instantly, HeyReach and EmailBison. CTA: "Start free". Secondary: "See a live demo" (opens a public demo agency, read-only).
   - Problem: clients churn because they can't see value; pay-per-meeting disputes.
   - How it works in 4 steps: connect → track → client verifies → invoice with proof.
   - Product screenshots (from demo data): ledger, portal, verification email on a phone, invoice with evidence appendix.
   - "Works with" logos (only where use is allowed; otherwise text names).
   - Objection handling FAQ (from IDEA/06): "Will my clients reject more meetings?", "We already have Smartlead's client portal", "Is our data safe?"
   - Founder note: ex-GTM engineer, founder-led setup in 24h.
   - Final CTA.
2. **Pricing:** the plan table from prompt 14, monthly/annual toggle, Growth highlighted, FAQ, risk reversal ("free until value").
3. **Public demo:** a read-only demo agency anyone can explore without signing up.
4. **Legal:** Privacy Policy, Terms of Service, **DPA** (we process the agency's client and lead data), sub-processor list (Supabase, Cloudflare, Resend, Google Gemini, Sentry, PostHog, payment provider), and a cookie notice if analytics cookies are used. Start from reputable free templates; mark them "to be reviewed by a lawyer before scaling".
5. **Security page:** RLS isolation, encryption of credentials, audit trail, data export and deletion, no AI training on customer data.
6. **Changelog page** (builds trust that the product is alive).

## Rules
- Lighthouse ≥ 95 on performance, accessibility, SEO and best practices.
- Static rendering, OG images per page, sitemap, robots, and basic SEO meta.
- No fake logos, testimonials, numbers or customer claims. Use only real ones as they arrive.

## Done when
- [ ] All pages live and responsive
- [ ] Sign-up CTA → onboarding works end to end
- [ ] Legal pages linked in the footer and in the sign-up flow
