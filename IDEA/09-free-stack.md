# 09 — Zero-Budget Tech and Marketing Stack

Goal: build, launch and market the product for **$0/month** plus a domain (~$10–15/year), and upgrade only when paying customers cover it.

Limits checked 2026-11-28 are marked ✅. Others are from general knowledge and marked *(verify)*; free tiers change often, so check each pricing page before relying on it.

---

## ⚠️ Important: Vercel's free plan cannot be used for a paid product
Vercel Hobby is **personal and non-commercial only**; any commercial use needs Pro ($20/mo). ✅ ([Vercel fair use](https://vercel.com/docs/limits/fair-use-guidelines), [Terms](https://vercel.com/terms))
**So we host on Cloudflare instead**, which has no commercial-use restriction on its free plan.

---

## 1. Build stack

| Need | Pick (free) | Free limits | Backup option |
|---|---|---|---|
| **Framework** | Next.js + TypeScript | Open source | — |
| **Hosting** | **Cloudflare Workers / Pages** (Next.js via OpenNext adapter) | 100,000 requests/day; 10 ms CPU per request ✅ ([CF limits](https://developers.cloudflare.com/workers/platform/limits/)) | Render or Netlify free *(verify commercial terms)*; Vercel Pro $20 once paying |
| **Database** | **Supabase** (Postgres) | 500 MB database, 1 GB file storage, 5 GB egress, 2 active projects; **pauses after 7 days inactive** ✅ ([Supabase pricing](https://supabase.com/pricing)) | Neon free (100 projects, scale to zero) ✅ ([Neon](https://neon.com/guides/neon-vs-supabase-free-plan)) |
| **Auth** | **Supabase Auth** (comes with the database) | 50,000 monthly active users ✅ | **Better Auth** (open source, self-hosted, free forever) |
| **File storage** (logos, PDFs) | Supabase Storage | 1 GB ✅ | Cloudflare R2 (free tier, no egress fees) *(verify)* |
| **Background jobs / cron** (poll APIs, send weekly reports) | **Cloudflare Cron Triggers** + Queues | Included in free Workers *(verify Queues on free)* | Upstash QStash free, Inngest free, Trigger.dev free *(verify)* |
| **Webhooks in** (Smartlead, Instantly, Calendly, Fathom) | Cloudflare Worker endpoint | Counts toward 100K/day ✅ | — |
| **Transactional email** (verification emails, reports, login) | **Resend** | **100/day, 3,000/month**, pauses at the limit (no surprise bills) ✅ ([Resend pricing](https://resend.com/pricing)) | Brevo free (~300/day) *(verify)* |
| **AI** (weekly report writing, reply classification) | Google Gemini free tier or Groq free tier for prototyping *(verify)* | Rate-limited | Claude Haiku: cheapest Claude model, pennies per report *(check current pricing)* |
| **Payments** (our own subscriptions) | **Stripe** (no monthly fee, % per transaction) | $0 until you get paid | **Lemon Squeezy, Paddle or Dodo Payments** as merchant of record: they handle global tax; useful if Stripe isn't fully available in your country *(verify fees)* |
| **Error tracking** | Sentry free (Developer plan) | ~5K errors/month *(verify)* | Better Stack free |
| **Product analytics** | **PostHog** free | ~1M events/month, plus session replays *(verify)* | Umami self-hosted |
| **Uptime monitoring** | UptimeRobot free | 50 monitors, 5-minute checks *(verify)* | Better Stack free |
| **Code + CI** | GitHub free + GitHub Actions | 2,000 Action minutes/month on private repos *(verify)* | — |
| **Domain + DNS** | **Cloudflare Registrar** (sells at cost, no markup) | **~$10–15/year: the only unavoidable cost** | Free domain via GitHub Student Pack (if eligible) |

### Keeping Supabase from pausing
The free plan pauses after 7 days of inactivity. Once real agencies use it daily this won't happen. Before launch, a daily Cloudflare cron job that pings the database keeps it awake.

### When to upgrade (only when revenue covers it)
| Trigger | Upgrade | Cost |
|---|---|---|
| Database over ~400 MB, or you need daily backups | Supabase Pro | ~$25/mo *(verify)* |
| More than 100 emails/day | Resend Pro | $20/mo for 50,000 ✅ |
| More than 100K requests/day or CPU limits | Cloudflare Workers Paid | ~$5/mo *(verify)* |

**Rule of thumb:** upgrade after your first 3–5 paying customers. At $79–199 each, they cover the whole stack.

---

## 2. Marketing and sales stack

| Need | Pick (free) | Notes |
|---|---|---|
| **Landing page** | Build it in the same Next.js app | No extra tool; free hosting on Cloudflare |
| **Waitlist / forms** | **Tally** free | Unlimited forms and responses *(verify)* |
| **Book discovery calls** | **Cal.com** free or Calendly free | One event type is enough |
| **Video calls** | Google Meet free | — |
| **Call notes / recordings** | Fathom free *(verify)* | Also handy to dogfood "meeting held" detection |
| **Lead lists** | **Apollo** free plan (limited credits), LinkedIn search, Clutch/DesignRush agency directories | Apollo credits are small; supplement manually |
| **LinkedIn outreach** | Manual: ~20–25 connection requests/day | Free and safest; automation tools cost money and risk your account |
| **Cold email** | **Not free to do properly.** Needs separate domains (~$10/yr each) plus inboxes (~$6/mo each on Google Workspace) | Start with LinkedIn + communities + personal Gmail replies. Add 1–2 domains once you have budget. Never cold email from your main product domain. |
| **Newsletter / onboarding emails** | **Brevo** or **MailerLite** free | Around 1,000 subscribers free *(verify)* |
| **Your own CRM** (track leads and calls) | Notion, Google Sheets, or HubSpot free CRM | Use the call-notes table from 07-validation-plan.md |
| **Social scheduling** | Buffer free (3 channels) *(verify)* | For LinkedIn and X posts |
| **Design / mockups** | Figma free, or build the mock directly in code | Canva free for social images |
| **SEO** | Google Search Console + Bing Webmaster Tools | Free; submit the free-tool pages |
| **Community** | Slack or Discord free | For founding customers |
| **Customer support chat** | Crisp free (2 seats) *(verify)* | Or just email + Slack early on |
| **Docs / help center** | Notion public pages, or Markdown in the app | — |
| **Launch** | Product Hunt, Indie Hackers, Reddit, LinkedIn | All free |

---

## 3. Free credits worth applying for
These can cover paid tiers for months or years. Each has eligibility rules *(verify each)*:
- **GitHub Student Developer Pack** (if you're a student): free domain, cloud credits and many tools.
- **Cloudflare for Startups:** Cloudflare credits.
- **Microsoft for Startups Founders Hub:** Azure credits, including OpenAI model access.
- **Google for Startups Cloud Program:** Google Cloud credits (Gemini).
- **AWS Activate:** AWS credits.
- **Supabase / PostHog / Sentry startup programs:** discounts or credits for early startups.
- **Anthropic startup programs:** sometimes offered through accelerators and VC partners.

---

## 4. Total cost

| Phase | Monthly cost |
|---|---|
| Validation (weeks 1–3) | **$0** (Cal.com, Tally, LinkedIn, Notion, Figma) |
| Building the MVP (weeks 4–9) | **$0** + domain ~$10–15/year |
| Founding beta (5–10 agencies) | **$0–5** (AI usage, maybe) |
| After first paying customers | ~$25–70/mo, covered by 1 customer |

---

## 5. Architecture on the free stack

```
Agencies & clients ──► Next.js app on Cloudflare (free)
                         │
          ┌──────────────┼───────────────────┐
          ▼              ▼                   ▼
   Supabase Auth   Supabase Postgres    Supabase Storage
   (50K MAU)       (500 MB: ledger,     (logos, invoice PDFs)
                    events, reports)
          ▲
          │ webhooks / API polling
Cloudflare Workers + Cron ◄── Smartlead, Instantly, Calendly, Cal.com, Fathom
          │
          ├──► AI (Gemini / Groq free → Claude Haiku later): weekly reports
          ├──► Resend (100/day): verification emails + reports
          └──► Stripe / Lemon Squeezy: subscriptions
PostHog (analytics) · Sentry (errors) · UptimeRobot (uptime)
```

### Free-tier pitfalls to design around
1. **10 ms CPU per request on Cloudflare free.** Keep handlers light; push heavy work (API polling, AI calls) into cron or queued jobs. Waiting on network calls doesn't count as CPU time.
2. **Resend's 100 emails/day.** Batch weekly reports, and send verification emails as daily digests instead of one per meeting.
3. **500 MB database.** Don't store full raw webhook payloads forever; keep normalized events and prune raw data after 30 days.
4. **Vendor lock-in.** Postgres plus standard auth means you can move from Supabase to Neon + Better Auth later if needed.
