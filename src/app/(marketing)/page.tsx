import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  BarChart3,
  CalendarCheck2,
  Check,
  FileCheck2,
  HeartPulse,
  Lock,
  MailCheck,
  Plug,
  ShieldCheck,
  Sparkles,
  Undo2,
  Users,
} from "lucide-react";
import { LiveLedger, VerifyEmailDemo } from "@/components/marketing/live-ledger";
import { Reveal } from "@/components/marketing/motion";
import { PLANS, PLAN_ORDER } from "@/lib/billing/plans";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: { absolute: "Heldproof: every meeting verified, every invoice backed by proof" },
  description:
    "The proof layer for outbound agencies. Track every meeting from booked to held to client-verified, give clients a white-label portal, and invoice with evidence. Works on top of Smartlead, Instantly, HeyReach and EmailBison.",
};

const TOOLS = ["Smartlead", "Instantly", "HeyReach", "EmailBison", "Cal.com", "Calendly", "Fathom", "Fireflies"];

const STEPS = [
  { icon: Plug, title: "Connect", body: "Add read-only keys for your sending tools and calendars. No migration, no deliverability risk." },
  { icon: CalendarCheck2, title: "Track", body: "Every booking lands in one ledger. Recordings and attendance turn “booked” into “held” automatically." },
  { icon: MailCheck, title: "Client verifies", body: "Your client confirms each held meeting in one click from email. No login. Silence auto-confirms." },
  { icon: FileCheck2, title: "Invoice with proof", body: "Only verified meetings become payable. Invoices carry an evidence appendix, so there's nothing to argue about." },
];

const FAQ = [
  {
    q: "Will my clients reject more meetings if they're asked?",
    a: "In practice, a clear process reduces disputes. Clients see the recording and attendee details, rate fit with one click, and anything unrated auto-confirms after the window you choose. You also learn why a meeting wasn't a fit, which makes targeting better.",
  },
  {
    q: "We already have Smartlead's (or Instantly's) client view. Why add this?",
    a: "Those views show sending activity from one tool. Heldproof sits across all of them and adds what clients actually pay for: proof that meetings happened, the client's own confirmation, and invoices tied to that proof.",
  },
  {
    q: "My clients won't log in to another portal.",
    a: "They don't have to. Verification happens from an email with two buttons. The portal is there for clients who want to look around.",
  },
  {
    q: "Is our data safe?",
    a: "Each agency's data is isolated at the database level with row-level security. API keys are encrypted, every change is written to an append-only audit trail, and we never use your data to train AI models. You can export or delete everything at any time.",
  },
  {
    q: "We bill on retainer, not per meeting.",
    a: "Proof still matters. Retainer clients churn when they can't see value. Verified meetings plus a plain-English weekly report make the value visible every week.",
  },
  {
    q: "What if you disappear?",
    a: "Month-to-month, export everything anytime, and we never touch your sending. Your outbound keeps running whatever happens to us.",
  },
];

function Eyebrow({ children }: { children: React.ReactNode }) {
  return <p className="font-mono text-xs tracking-wider text-accent uppercase">{children}</p>;
}

export default function Home() {
  return (
    <>
      {/* ── Hero ──────────────────────────────────────────────────────────── */}
      <section className="relative overflow-hidden">
        <div className="bg-ledger-grid hp-mask-fade-b absolute inset-0 -z-10" aria-hidden />
        <div className="hp-glow absolute inset-0 -z-10" aria-hidden />
        <div className="mx-auto grid max-w-6xl items-center gap-14 px-4 pt-16 pb-20 sm:px-6 lg:grid-cols-[1.05fr_1fr] lg:pt-24">
          <div className="text-center lg:text-left">
            <Link
              href="/#how"
              className="hp-rise group inline-flex items-center gap-2 rounded-full border bg-surface/80 px-3 py-1 text-xs text-muted-foreground backdrop-blur transition-colors hover:text-foreground"
            >
              <span className="hp-pulse size-1.5 rounded-full bg-accent" aria-hidden />
              The proof layer for outbound agencies
              <ArrowRight className="size-3 transition-transform group-hover:translate-x-0.5" aria-hidden />
            </Link>
            <h1 className="hp-rise mt-6 text-4xl font-semibold tracking-tight text-balance sm:text-5xl lg:text-6xl" style={{ animationDelay: "80ms" }}>
              Every meeting verified.
              <br />
              <span className="hp-shimmer-text">Every invoice backed by proof.</span>
            </h1>
            <p className="hp-rise mx-auto mt-6 max-w-xl text-base text-pretty text-muted-foreground sm:text-lg lg:mx-0" style={{ animationDelay: "160ms" }}>
              Track every meeting from booked to held to client-verified, give clients a branded portal, and send invoices nobody can argue with. Works on top of Smartlead, Instantly, HeyReach and EmailBison.
            </p>
            <div className="hp-rise mt-8 flex flex-col items-center gap-3 sm:flex-row sm:justify-center lg:justify-start" style={{ animationDelay: "240ms" }}>
              <Link
                href="/signup"
                className="group inline-flex h-11 items-center gap-2 rounded-lg bg-foreground px-6 text-sm font-medium text-background shadow-lg shadow-foreground/10 transition-all hover:-translate-y-0.5 hover:shadow-xl"
              >
                Start free <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden />
              </Link>
              <Link href="/#product" className="inline-flex h-11 items-center gap-2 rounded-lg border bg-surface px-6 text-sm font-medium transition-colors hover:bg-muted">
                See how it works
              </Link>
            </div>
            <ul className="hp-rise mt-8 flex flex-wrap justify-center gap-x-5 gap-y-2 text-[13px] text-muted-foreground lg:justify-start" style={{ animationDelay: "320ms" }}>
              {["Free plan, no card", "Read-only API keys", "Set up for you in 24h"].map((t) => (
                <li key={t} className="inline-flex items-center gap-1.5">
                  <Check className="size-3.5 text-accent" aria-hidden /> {t}
                </li>
              ))}
            </ul>
          </div>

          <div className="hp-rise relative" style={{ animationDelay: "200ms" }}>
            <LiveLedger />
            <div className="hp-float absolute -bottom-8 -left-6 hidden rounded-lg border bg-surface px-3.5 py-2.5 shadow-xl sm:block" style={{ ["--hp-rot" as string]: "-3deg" }}>
              <p className="flex items-center gap-2 text-xs font-medium">
                <ShieldCheck className="size-4 text-status-verified" aria-hidden /> Client verified via email
              </p>
              <p className="mt-0.5 font-mono text-[10px] text-muted-foreground">Recording · 31 min · both joined</p>
            </div>
          </div>
        </div>
      </section>

      {/* ── Works with marquee ───────────────────────────────────────────── */}
      <section id="integrations" className="border-y bg-surface py-8">
        <p className="text-center text-xs text-muted-foreground">Keep your stack. Heldproof reads from it.</p>
        <div className="hp-mask-fade-x mt-5 overflow-hidden">
          <div className="hp-marquee flex w-max gap-12 pr-12">
            {[...TOOLS, ...TOOLS].map((t, i) => (
              <span key={i} className="font-mono text-lg font-medium tracking-tight whitespace-nowrap text-muted-foreground/80">
                {t}
              </span>
            ))}
          </div>
        </div>
      </section>

      {/* ── Problem ──────────────────────────────────────────────────────── */}
      <section className="mx-auto max-w-6xl px-4 py-24 sm:px-6">
        <Reveal className="mx-auto max-w-2xl text-center">
          <Eyebrow>The problem</Eyebrow>
          <h2 className="mt-3 text-3xl font-semibold tracking-tight text-balance sm:text-4xl">You booked the meetings. Proving it is the hard part.</h2>
          <p className="mt-4 text-pretty text-muted-foreground">
            Sending tools report activity. Clients pay for outcomes. The gap between the two is where disputes, discounts and churn happen.
          </p>
        </Reveal>
        <div className="mt-14 grid gap-5 md:grid-cols-3">
          {[
            { t: "“We only had six meetings, not nine.”", d: "Pay-per-meeting invoices turn into negotiations because nobody agreed on what counted, or when." },
            { t: "“What are we paying you for?”", d: "Retainer clients can't see value in a CSV export. Three quiet weeks and they start shopping around." },
            { t: "Five tools, zero single source of truth", d: "Bookings live in calendars, replies in sequencers, recordings in Fathom. Reporting eats your Fridays." },
          ].map((c, i) => (
            <Reveal key={c.t} delay={i * 90} className="rounded-xl border bg-surface p-6">
              <p className="text-lg font-medium tracking-tight">{c.t}</p>
              <p className="mt-2 text-sm text-pretty text-muted-foreground">{c.d}</p>
            </Reveal>
          ))}
        </div>
      </section>

      {/* ── How it works ─────────────────────────────────────────────────── */}
      <section id="how" className="relative scroll-mt-16 border-y bg-surface py-24">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <Reveal className="max-w-2xl">
            <Eyebrow>How it works</Eyebrow>
            <h2 className="mt-3 text-3xl font-semibold tracking-tight text-balance sm:text-4xl">From booked to paid, with proof at every step.</h2>
          </Reveal>
          <Reveal className="relative mt-14">
            <svg className="absolute top-6 left-0 hidden h-2 w-full lg:block" viewBox="0 0 1000 8" preserveAspectRatio="none" aria-hidden>
              <path d="M40 4 H960" className="hp-draw-path stroke-accent" strokeWidth="2" strokeDasharray="6 6" fill="none" style={{ ["--hp-len" as string]: 920 }} />
            </svg>
            <ol className="grid gap-8 lg:grid-cols-4">
              {STEPS.map((s, i) => (
                <li key={s.title} className="relative" style={{ transitionDelay: `${i * 120}ms` }}>
                  <span className="relative z-10 inline-flex size-12 items-center justify-center rounded-xl border bg-background shadow-sm">
                    <s.icon className="size-5 text-accent" aria-hidden />
                  </span>
                  <p className="mt-5 font-mono text-xs text-muted-foreground">0{i + 1}</p>
                  <h3 className="mt-1 text-lg font-semibold tracking-tight">{s.title}</h3>
                  <p className="mt-2 text-sm text-pretty text-muted-foreground">{s.body}</p>
                </li>
              ))}
            </ol>
          </Reveal>
        </div>
      </section>

      {/* ── Product bento ────────────────────────────────────────────────── */}
      <section id="product" className="mx-auto max-w-6xl scroll-mt-16 px-4 py-24 sm:px-6">
        <Reveal className="mx-auto max-w-2xl text-center">
          <Eyebrow>The product</Eyebrow>
          <h2 className="mt-3 text-3xl font-semibold tracking-tight text-balance sm:text-4xl">Everything your client needs to trust the number.</h2>
        </Reveal>
        <div className="mt-14 grid gap-5 md:grid-cols-6">
          <Reveal className="group relative overflow-hidden rounded-2xl border bg-surface p-6 md:col-span-4 md:row-span-2">
            <div className="flex items-center gap-2 text-sm font-medium">
              <MailCheck className="size-4 text-accent" aria-hidden /> One-click client verification
            </div>
            <p className="mt-2 max-w-md text-sm text-pretty text-muted-foreground">
              After each held meeting, your client gets a branded email with the evidence and two buttons. One tap, done. Batched so they get one email, not ten.
            </p>
            <div className="mt-8 grid items-end gap-6 sm:grid-cols-[auto_1fr]">
              <VerifyEmailDemo />
              <ul className="hidden gap-3 self-center text-sm sm:grid">
                {["Recording, transcript and attendance attached", "Reason captured when it's not a fit", "Auto-confirms after your chosen window", "Every answer lands in the audit trail"].map((t, i) => (
                  <li key={t} className="flex items-start gap-2.5" style={{ animationDelay: `${i * 100}ms` }}>
                    <span className="mt-0.5 inline-flex size-5 shrink-0 items-center justify-center rounded-full bg-accent-soft">
                      <Check className="size-3 text-accent" aria-hidden />
                    </span>
                    {t}
                  </li>
                ))}
              </ul>
            </div>
          </Reveal>
          <Reveal className="flex flex-col overflow-hidden rounded-2xl border bg-surface p-6 md:col-span-2">
            <Users className="size-5 text-accent" aria-hidden />
            <p className="mt-4 font-medium">White-label client portal</p>
            <p className="mt-1.5 text-sm text-pretty text-muted-foreground">Your logo, your colours. Clients see their meetings, proof and reports, and nothing else.</p>
            <div className="mt-5 -mb-10 rounded-t-lg border bg-background p-3 shadow-sm transition-transform duration-500 group-hover:-translate-y-1" aria-hidden>
              <div className="flex items-center gap-2">
                <span className="size-4 rounded bg-[#6d28d9]" />
                <span className="h-2 w-16 rounded bg-foreground/15" />
                <span className="ml-auto h-2 w-8 rounded bg-foreground/10" />
              </div>
              {["Verified", "Verified", "Held"].map((s, i) => (
                <div key={i} className="mt-2.5 flex items-center gap-2">
                  <span className="h-2 flex-1 rounded bg-foreground/10" />
                  <span className={cn("rounded-full px-1.5 py-0.5 text-[9px] font-medium", s === "Held" ? "bg-status-held/10 text-status-held" : "bg-status-verified/10 text-status-verified")}>{s}</span>
                </div>
              ))}
            </div>
          </Reveal>
          <Reveal delay={90} className="flex flex-col overflow-hidden rounded-2xl border bg-surface p-6 md:col-span-2">
            <FileCheck2 className="size-5 text-accent" aria-hidden />
            <p className="mt-4 font-medium">Invoices with an evidence appendix</p>
            <p className="mt-1.5 text-sm text-pretty text-muted-foreground">Per held, per qualified, retainer or hybrid. Disputed meetings are held back automatically.</p>
            <div className="relative mt-5 -mb-10 h-28" aria-hidden>
              <div className="absolute top-3 left-6 right-0 h-full rotate-2 rounded-t-lg border bg-muted/60" />
              <div className="absolute inset-x-0 top-0 h-full rounded-t-lg border bg-background p-3 shadow-sm">
                <div className="flex justify-between font-mono text-[10px]">
                  <span className="font-semibold">INV-2026-0042</span>
                  <span className="text-muted-foreground">Due in 14 days</span>
                </div>
                {[["9 verified meetings × $250", "$2,250"], ["1 disputed (held back)", "$0"]].map(([a, b]) => (
                  <div key={a} className="mt-2 flex justify-between text-[10px]">
                    <span className="text-muted-foreground">{a}</span>
                    <span className="font-mono">{b}</span>
                  </div>
                ))}
                <div className="mt-2 flex justify-between border-t pt-2 text-[11px] font-semibold">
                  <span>Total</span>
                  <span className="font-mono">$2,250</span>
                </div>
              </div>
            </div>
          </Reveal>
          {[
            { icon: Sparkles, t: "AI weekly reports", d: "A plain-English summary for every client, written from real numbers. The AI narrates; it never invents figures." },
            { icon: HeartPulse, t: "Client health", d: "Spot falling show rates, low fit scores and open disputes before the client brings them up." },
            { icon: BarChart3, t: "Cross-tool dashboard", d: "Sends, replies, bookings and verified meetings for every client, in one place." },
          ].map((f, i) => (
            <Reveal key={f.t} delay={i * 90} className="rounded-2xl border bg-surface p-6 md:col-span-2">
              <f.icon className="size-5 text-accent" aria-hidden />
              <p className="mt-4 font-medium">{f.t}</p>
              <p className="mt-1.5 text-sm text-pretty text-muted-foreground">{f.d}</p>
            </Reveal>
          ))}
        </div>
      </section>

      {/* ── Trust strip ──────────────────────────────────────────────────── */}
      <section className="border-y bg-surface">
        <div className="mx-auto grid max-w-6xl gap-px bg-border sm:grid-cols-3">
          {[
            { icon: Lock, t: "Isolated by design", d: "Row-level security on every table. Encrypted API keys." },
            { icon: ShieldCheck, t: "Append-only audit trail", d: "Every status change is recorded with who, when and why." },
            { icon: Undo2, t: "No lock-in", d: "Month-to-month. Export or delete everything, any time." },
          ].map((f, i) => (
            <Reveal key={f.t} delay={i * 80} className="flex gap-4 bg-surface px-6 py-8">
              <f.icon className="mt-0.5 size-5 shrink-0 text-accent" aria-hidden />
              <div>
                <p className="font-medium">{f.t}</p>
                <p className="mt-1 text-sm text-muted-foreground">{f.d}</p>
              </div>
            </Reveal>
          ))}
        </div>
      </section>

      {/* ── Pricing teaser ───────────────────────────────────────────────── */}
      <section className="mx-auto max-w-6xl px-4 py-24 sm:px-6">
        <Reveal className="mx-auto max-w-2xl text-center">
          <Eyebrow>Pricing</Eyebrow>
          <h2 className="mt-3 text-3xl font-semibold tracking-tight text-balance sm:text-4xl">Free until it pays for itself.</h2>
          <p className="mt-4 text-pretty text-muted-foreground">Start with one client for free. Upgrade when you&apos;re ready to verify and invoice.</p>
        </Reveal>
        <div className="mt-12 grid gap-4 md:grid-cols-4">
          {PLAN_ORDER.map((id, i) => {
            const p = PLANS[id];
            const featured = id === "growth";
            return (
              <Reveal
                key={id}
                delay={i * 80}
                className={cn("relative flex flex-col rounded-2xl border bg-surface p-6 transition-transform hover:-translate-y-1", featured && "border-accent shadow-lg shadow-accent/10")}
              >
                {featured && <span className="absolute -top-3 left-6 rounded-full bg-accent px-2.5 py-0.5 text-[11px] font-medium text-accent-foreground">Most popular</span>}
                <p className="font-medium">{p.name}</p>
                <p className="mt-3">
                  <span className="font-mono text-3xl font-semibold tracking-tight">${p.priceMonthly}</span>
                  <span className="text-sm text-muted-foreground">/mo</span>
                </p>
                <p className="mt-2 text-sm text-muted-foreground">{p.tagline}</p>
                <ul className="mt-5 grid gap-2 text-sm">
                  {p.highlights.slice(0, 4).map((h) => (
                    <li key={h} className="flex gap-2">
                      <Check className="mt-0.5 size-4 shrink-0 text-accent" aria-hidden /> {h}
                    </li>
                  ))}
                </ul>
              </Reveal>
            );
          })}
        </div>
        <p className="mt-8 text-center">
          <Link href="/pricing" className="group inline-flex items-center gap-1.5 text-sm font-medium text-accent">
            Compare plans <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden />
          </Link>
        </p>
      </section>

      {/* ── FAQ ──────────────────────────────────────────────────────────── */}
      <section id="faq" className="scroll-mt-16 border-t bg-surface py-24">
        <div className="mx-auto grid max-w-6xl gap-12 px-4 sm:px-6 lg:grid-cols-[1fr_1.6fr]">
          <Reveal>
            <Eyebrow>Questions</Eyebrow>
            <h2 className="mt-3 text-3xl font-semibold tracking-tight text-balance">The honest answers.</h2>
            <p className="mt-4 text-pretty text-muted-foreground">
              Something else on your mind? Email the founder. You&apos;ll get a reply from a person, usually the same day.
            </p>
          </Reveal>
          <div className="divide-y rounded-2xl border bg-background">
            {FAQ.map((f) => (
              <details key={f.q} className="group px-6 py-5 [&_summary::-webkit-details-marker]:hidden">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-medium">
                  {f.q}
                  <span className="relative size-4 shrink-0" aria-hidden>
                    <span className="absolute top-1/2 left-0 h-px w-4 bg-foreground" />
                    <span className="absolute top-0 left-1/2 h-4 w-px bg-foreground transition-transform duration-300 group-open:rotate-90 group-open:opacity-0" />
                  </span>
                </summary>
                <p className="mt-3 text-sm text-pretty text-muted-foreground">{f.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* ── Founder note ─────────────────────────────────────────────────── */}
      <section className="mx-auto max-w-3xl px-4 py-24 sm:px-6">
        <Reveal className="rounded-2xl border bg-surface p-8 sm:p-10">
          <p className="text-lg leading-relaxed text-pretty sm:text-xl">
            &ldquo;I spent years as a GTM engineer watching great outbound work get discounted because nobody could prove what happened after the booking. Heldproof is the tool I wanted: one honest ledger that the agency and the client both trust.&rdquo;
          </p>
          <div className="mt-6 flex items-center gap-3">
            <span className="inline-flex size-10 items-center justify-center rounded-full bg-foreground font-mono text-sm font-semibold text-background">HP</span>
            <div>
              <p className="text-sm font-medium">The founder</p>
              <p className="text-xs text-muted-foreground">Ex-GTM engineer. Will set up your workspace with you within 24 hours.</p>
            </div>
          </div>
        </Reveal>
      </section>

      {/* ── Final CTA ────────────────────────────────────────────────────── */}
      <section className="relative overflow-hidden border-t">
        <div className="bg-ledger-grid absolute inset-0 -z-10 opacity-70" aria-hidden />
        <div className="absolute inset-0 -z-10 [background:radial-gradient(50%_60%_at_50%_100%,color-mix(in_oklab,var(--accent)_18%,transparent),transparent_70%)]" aria-hidden />
        <Reveal className="mx-auto max-w-3xl px-4 py-28 text-center sm:px-6">
          <h2 className="text-3xl font-semibold tracking-tight text-balance sm:text-5xl">Stop arguing about meetings. Start proving them.</h2>
          <p className="mx-auto mt-5 max-w-xl text-pretty text-muted-foreground">Explore with realistic demo data in under a minute. Nothing is emailed to anyone until you say so.</p>
          <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <Link href="/signup" className="group inline-flex h-11 items-center gap-2 rounded-lg bg-foreground px-6 text-sm font-medium text-background transition-all hover:-translate-y-0.5">
              Start free <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden />
            </Link>
            <Link href="/pricing" className="inline-flex h-11 items-center rounded-lg border bg-surface px-6 text-sm font-medium hover:bg-muted">
              View pricing
            </Link>
          </div>
        </Reveal>
      </section>
    </>
  );
}
