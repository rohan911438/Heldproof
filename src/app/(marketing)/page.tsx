import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, ArrowUpRight, Check, Minus } from "lucide-react";
import { CalendarArtifact, InvoiceArtifact, RecordingArtifact, VerifyArtifact } from "@/components/marketing/artifacts";
import { LiveLedger } from "@/components/marketing/live-ledger";
import { Reveal } from "@/components/marketing/motion";
import { LifecycleStory, ScrollWords } from "@/components/marketing/story";
import { PLANS, PLAN_ORDER } from "@/lib/billing/plans";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: { absolute: "Heldproof: meetings you can prove" },
  description:
    "The proof layer for outbound agencies. Track every meeting from booked to held to client-verified, give clients a white-label portal, and invoice with evidence. Works on top of Smartlead, Instantly, HeyReach and EmailBison.",
};

const TOOLS = ["Smartlead", "Instantly", "HeyReach", "EmailBison", "Cal.com", "Calendly", "Fathom", "Fireflies"];

const STEPS = [
  { n: "01", title: "Booked", body: "Every booking from every calendar and sequencer lands in one ledger, already tied to the right client and campaign.", artifact: <CalendarArtifact /> },
  { n: "02", title: "Held", body: "The recording or attendance from Fathom, Fireflies or Cal.com turns “booked” into “held”, with the proof attached.", artifact: <RecordingArtifact /> },
  { n: "03", title: "Verified", body: "Your client confirms with one tap from email. No login. Anything they don't answer auto-confirms after your window.", artifact: <VerifyArtifact /> },
  { n: "04", title: "Invoiced", body: "Only verified meetings become billable. The invoice carries an evidence appendix, so there's nothing left to argue about.", artifact: <InvoiceArtifact /> },
];

const COMPARE: [string, string, string][] = [
  ["What counts as a meeting", "Argued about at month end", "Agreed in the ledger, the moment it happens"],
  ["Proof it happened", "Screenshots on request", "Recording, attendance and invite attached"],
  ["Client sign-off", "“Let me check with the team”", "One tap from email, or auto-confirmed"],
  ["Invoices", "Built by hand from five tools", "Generated from verified meetings, with evidence"],
  ["Weekly reporting", "Your Friday afternoon", "Drafted by AI from real numbers, you approve"],
];

const FEATURES = [
  { t: "White-label client portal", d: "Your logo and colours. Clients see their meetings, proof and reports, and nothing else." },
  { t: "AI weekly reports", d: "A plain-English summary per client, written from real numbers. The AI narrates; it never invents a figure." },
  { t: "Disputes with a paper trail", d: "When a client pushes back, the thread, the evidence and the resolution live on the meeting." },
  { t: "Client health", d: "Falling show rates, low fit scores and open disputes surface before your client brings them up." },
  { t: "Every billing model", d: "Per held, per qualified, retainer or hybrid. Caps, mid-month price changes and voids handled." },
  { t: "Append-only audit trail", d: "Every status change is recorded with who, when and why. Undo within ten minutes, never silently." },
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
  { q: "My clients won't log in to another portal.", a: "They don't have to. Verification happens from an email with two buttons. The portal is there for clients who want to look around." },
  {
    q: "Is our data safe?",
    a: "Each agency's data is isolated at the database level with row-level security. API keys are encrypted, every change is written to an append-only audit trail, and we never use your data to train AI models. You can export or delete everything at any time.",
  },
  { q: "We bill on retainer, not per meeting.", a: "Proof still matters. Retainer clients churn when they can't see value. Verified meetings plus a plain-English weekly report make the value visible every week." },
  { q: "What if you disappear?", a: "Month-to-month, export everything anytime, and we never touch your sending. Your outbound keeps running whatever happens to us." },
];

function Kicker({ children }: { children: React.ReactNode }) {
  return (
    <p className="flex items-center gap-3 text-sm text-muted-foreground">
      <span className="h-px w-8 bg-current opacity-40" aria-hidden />
      {children}
    </p>
  );
}

export default function Home() {
  return (
    <>
      {/* ── Hero (always dark, grained) ───────────────────────────────────── */}
      <section className="theme-ink hp-grain relative overflow-hidden">
        <div className="bg-ledger-grid hp-mask-fade-b absolute inset-0 opacity-60" aria-hidden />
        <div className="mx-auto max-w-6xl px-4 pt-20 sm:px-6 lg:pt-28">
          <div className="mx-auto max-w-4xl text-center">
            <Link
              href="/#story"
              className="hp-rise group inline-flex items-center gap-2 rounded-full border bg-surface/60 py-1 pr-3 pl-1 text-xs text-muted-foreground backdrop-blur transition-colors hover:text-foreground"
            >
              <span className="rounded-full bg-accent px-2 py-0.5 font-medium text-accent-foreground">New</span>
              Fathom &amp; Fireflies mark meetings held automatically
              <ArrowRight className="size-3 transition-transform group-hover:translate-x-0.5" aria-hidden />
            </Link>
            <h1 className="hp-rise mt-8 text-[clamp(3rem,9vw,7.5rem)] leading-[0.92] font-semibold tracking-[-0.045em] text-balance" style={{ animationDelay: "80ms" }}>
              <span className="hp-ink-gradient">Meetings you</span>
              <br />
              <span className="font-light text-muted-foreground">can </span>
              <span className="relative inline-block font-display tracking-[-0.02em] text-accent italic">
                prove.
                <svg className="hp-draw absolute -bottom-[0.08em] left-[2%] w-[96%]" viewBox="0 0 300 24" fill="none" preserveAspectRatio="none" aria-hidden>
                  <path d="M4 16 C 70 6, 150 4, 296 12" stroke="currentColor" strokeWidth="5" strokeLinecap="round" />
                </svg>
              </span>
            </h1>
            <p className="hp-rise mx-auto mt-9 max-w-2xl text-lg leading-relaxed text-pretty text-muted-foreground sm:text-xl" style={{ animationDelay: "160ms" }}>
              The <span className="font-medium text-foreground">proof layer</span> for outbound agencies. Every meeting tracked from{" "}
              <span className="hp-pill border-status-booked/40 bg-status-booked/15 text-status-booked">booked</span> to{" "}
              <span className="hp-pill border-status-held/40 bg-status-held/15 text-status-held">held</span> to{" "}
              <span className="hp-pill border-accent/40 bg-accent/15 text-accent">client-verified</span>, and every invoice backed by{" "}
              <span className="hp-marker text-foreground">evidence</span>.
            </p>
            <div className="hp-rise mt-10 flex flex-col items-center justify-center gap-3 sm:flex-row" style={{ animationDelay: "240ms" }}>
              <Link
                href="/signup"
                className="hp-shine group relative inline-flex h-12 items-center gap-2 overflow-hidden rounded-full bg-accent px-7 text-sm font-semibold text-accent-foreground shadow-[0_0_0_1px_rgba(52,195,138,0.4),0_12px_40px_-8px_rgba(52,195,138,0.55)] transition-transform hover:-translate-y-0.5"
              >
                Start free <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden />
              </Link>
              <Link href="/#story" className="group inline-flex h-12 items-center gap-2 rounded-full border bg-surface/40 px-7 text-sm font-medium backdrop-blur transition-colors hover:bg-surface">
                <span className="relative flex size-2">
                  <span className="hp-pulse absolute inset-0 rounded-full bg-accent" />
                  <span className="relative size-2 rounded-full bg-accent" />
                </span>
                See a meeting&apos;s life
              </Link>
            </div>
            <ul className="hp-rise mt-7 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-[13px] text-muted-foreground" style={{ animationDelay: "320ms" }}>
              {["Free plan", "No card", "Read-only API keys", "Set up with you in 24 hours"].map((t) => (
                <li key={t} className="inline-flex items-center gap-1.5">
                  <Check className="size-3.5 text-accent" aria-hidden />
                  {t}
                </li>
              ))}
            </ul>
          </div>

          <div className="relative mt-20">
            <div className="hp-aurora absolute -inset-x-10 -top-10 bottom-0" aria-hidden />
            <div className="hp-settle relative mx-auto max-w-4xl" style={{ animationDelay: "350ms" }}>
              <LiveLedger className="shadow-[0_40px_120px_-30px_rgba(52,195,138,0.35)]" />
            </div>
          </div>
        </div>
        {/* Tools strip, inside the dark band so the hero ends on a clean edge. */}
        <div id="integrations" className="relative mt-20 border-t py-8">
          <p className="text-center text-xs text-muted-foreground">Keep your stack. Heldproof reads from it, never writes.</p>
          <div className="hp-mask-fade-x mt-5 overflow-hidden">
            <div className="hp-marquee flex w-max gap-14 pr-14">
              {[...TOOLS, ...TOOLS].map((t, i) => (
                <span key={i} className="text-xl font-medium tracking-tight whitespace-nowrap text-muted-foreground/70">
                  {t}
                </span>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ── Statement ────────────────────────────────────────────────────── */}
      <section className="mx-auto max-w-5xl px-4 py-32 sm:px-6 lg:py-44">
        <Kicker>Why this exists</Kicker>
        <ScrollWords
          className="mt-8 text-[clamp(1.75rem,4vw,3.25rem)] leading-[1.15] font-medium tracking-tight"
          text="Sending tools report activity. Clients pay for outcomes. The gap between the two is where disputes, discounts and churn live. Heldproof closes it with proof both sides already trust."
          accent={["outcomes", "proof"]}
        />
      </section>

      {/* ── Lifecycle story ──────────────────────────────────────────────── */}
      <section id="story" className="scroll-mt-16 border-t">
        <div className="mx-auto max-w-6xl px-4 py-24 sm:px-6 lg:py-32">
          <Reveal className="max-w-3xl">
            <Kicker>How it works</Kicker>
            <h2 className="mt-6 text-4xl font-semibold tracking-tight text-balance sm:text-6xl">
              One meeting, <span className="font-display font-normal italic">four</span> moments of proof.
            </h2>
          </Reveal>
          <div className="mt-16 lg:mt-24">
            <LifecycleStory steps={STEPS} />
          </div>
        </div>
      </section>

      {/* ── Without / with ───────────────────────────────────────────────── */}
      <section id="product" className="scroll-mt-16 border-t bg-surface">
        <div className="mx-auto max-w-6xl px-4 py-24 sm:px-6 lg:py-32">
          <Reveal className="grid gap-6 lg:grid-cols-[1fr_1.2fr] lg:items-end">
            <div>
              <Kicker>The difference</Kicker>
              <h2 className="mt-6 text-4xl font-semibold tracking-tight text-balance sm:text-5xl">
                Month end, <span className="font-display font-normal italic">without</span> the argument.
              </h2>
            </div>
            <p className="text-pretty text-muted-foreground lg:pb-2">
              Agencies don&apos;t lose clients over meetings. They lose them over doubt. Here&apos;s what changes when both sides look at the same ledger.
            </p>
          </Reveal>
          <Reveal className="mt-14 overflow-hidden rounded-3xl border bg-background">
            <div className="grid grid-cols-[1.1fr_1fr_1fr] border-b text-sm font-medium max-md:hidden">
              <div className="px-6 py-4 text-muted-foreground">&nbsp;</div>
              <div className="px-6 py-4 text-muted-foreground">Today</div>
              <div className="bg-accent-soft/60 px-6 py-4 text-status-verified">With Heldproof</div>
            </div>
            <ul className="divide-y">
              {COMPARE.map(([k, before, after]) => (
                <li key={k} className="grid gap-1 px-6 py-5 md:grid-cols-[1.1fr_1fr_1fr] md:gap-0 md:p-0">
                  <p className="font-medium md:px-6 md:py-5">{k}</p>
                  <p className="flex items-start gap-2 text-sm text-muted-foreground md:px-6 md:py-5">
                    <Minus className="mt-0.5 size-4 shrink-0 opacity-60" aria-hidden /> {before}
                  </p>
                  <p className="flex items-start gap-2 text-sm md:bg-accent-soft/40 md:px-6 md:py-5">
                    <Check className="mt-0.5 size-4 shrink-0 text-status-verified" aria-hidden /> {after}
                  </p>
                </li>
              ))}
            </ul>
          </Reveal>

          <div className="mt-24 grid gap-x-12 gap-y-0 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((f, i) => (
              <Reveal key={f.t} delay={(i % 3) * 80} className="border-t py-7">
                <p className="font-mono text-xs text-muted-foreground">{String(i + 1).padStart(2, "0")}</p>
                <h3 className="mt-3 text-lg font-semibold tracking-tight">{f.t}</h3>
                <p className="mt-2 text-sm text-pretty text-muted-foreground">{f.d}</p>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* ── Pricing teaser ───────────────────────────────────────────────── */}
      <section className="border-t">
        <div className="mx-auto max-w-6xl px-4 py-24 sm:px-6 lg:py-32">
          <Reveal className="flex flex-wrap items-end justify-between gap-6">
            <div className="max-w-2xl">
              <Kicker>Pricing</Kicker>
              <h2 className="mt-6 text-4xl font-semibold tracking-tight text-balance sm:text-5xl">
                Free until it <span className="font-display font-normal italic">pays for itself.</span>
              </h2>
            </div>
            <Link href="/pricing" className="group inline-flex items-center gap-1.5 text-sm font-medium">
              <span className="hp-link">Compare every plan</span> <ArrowUpRight className="size-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" aria-hidden />
            </Link>
          </Reveal>
          <div className="mt-14 grid overflow-hidden rounded-3xl border md:grid-cols-4">
            {PLAN_ORDER.map((id, i) => {
              const p = PLANS[id];
              const featured = id === "growth";
              return (
                <Reveal key={id} delay={i * 70} className={cn("relative flex flex-col p-7 max-md:border-b md:border-r md:last:border-r-0", featured ? "theme-ink" : "bg-surface")}>
                  <div className="flex items-center justify-between">
                    <p className="font-medium">{p.name}</p>
                    {featured && <span className="rounded-full bg-accent px-2 py-0.5 text-[11px] font-medium text-accent-foreground">Most popular</span>}
                  </div>
                  <p className="mt-6">
                    <span className="font-display text-5xl">${p.priceMonthly}</span>
                    <span className="text-sm text-muted-foreground"> /month</span>
                  </p>
                  <p className="mt-3 text-sm text-pretty text-muted-foreground">{p.tagline}</p>
                  <ul className="mt-6 grid gap-2.5 text-sm">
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
        </div>
      </section>

      {/* ── FAQ ──────────────────────────────────────────────────────────── */}
      <section id="faq" className="scroll-mt-16 border-t bg-surface">
        <div className="mx-auto grid max-w-6xl gap-12 px-4 py-24 sm:px-6 lg:grid-cols-[1fr_1.5fr] lg:py-32">
          <Reveal>
            <Kicker>Questions</Kicker>
            <h2 className="mt-6 text-4xl font-semibold tracking-tight text-balance sm:text-5xl">
              The <span className="font-display font-normal italic">honest</span> answers.
            </h2>
            <p className="mt-5 max-w-sm text-pretty text-muted-foreground">Something else on your mind? Email the founder. You&apos;ll get a reply from a person, usually the same day.</p>
          </Reveal>
          <div className="border-b">
            {FAQ.map((f) => (
              <details key={f.q} className="group border-t py-6 [&_summary::-webkit-details-marker]:hidden">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-6 text-lg font-medium tracking-tight">
                  {f.q}
                  <span className="relative inline-flex size-8 shrink-0 items-center justify-center rounded-full border transition-colors group-open:bg-foreground group-open:text-background" aria-hidden>
                    <span className="absolute h-px w-3 bg-current" />
                    <span className="absolute h-3 w-px bg-current transition-transform duration-300 group-open:rotate-90 group-open:opacity-0" />
                  </span>
                </summary>
                <p className="mt-4 max-w-2xl text-pretty text-muted-foreground">{f.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* ── Founder note + final CTA (dark) ──────────────────────────────── */}
      <section className="theme-ink hp-grain relative overflow-hidden">
        <div className="hp-aurora absolute inset-x-0 -bottom-1/2 h-full opacity-70" aria-hidden />
        <div className="relative mx-auto max-w-5xl px-4 py-28 sm:px-6 lg:py-40">
          <Reveal>
            <p className="font-display text-[clamp(1.75rem,3.6vw,3rem)] leading-[1.15] text-pretty">
              &ldquo;I spent years as a GTM engineer watching great outbound get discounted because nobody could prove what happened after the booking. Heldproof is the ledger I wanted: one record the agency and the client both trust.&rdquo;
            </p>
            <p className="mt-8 text-sm text-muted-foreground">The founder · ex-GTM engineer · will set up your workspace with you within 24 hours</p>
          </Reveal>
          <Reveal className="mt-24 flex flex-col items-start justify-between gap-8 border-t pt-12 md:flex-row md:items-end">
            <h2 className="max-w-2xl text-4xl font-semibold tracking-tight text-balance sm:text-6xl">
              Stop arguing about meetings. <span className="font-display font-normal text-accent italic">Prove them.</span>
            </h2>
            <div className="flex shrink-0 flex-col gap-3 sm:flex-row">
              <Link href="/signup" className="group inline-flex h-12 items-center gap-2 rounded-full bg-foreground px-7 text-sm font-medium text-background transition-transform hover:-translate-y-0.5">
                Start free <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden />
              </Link>
              <Link href="/pricing" className="inline-flex h-12 items-center rounded-full border px-7 text-sm font-medium hover:bg-surface">
                View pricing
              </Link>
            </div>
          </Reveal>
        </div>
      </section>
    </>
  );
}
