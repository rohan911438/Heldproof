import type { Metadata } from "next";
import Link from "next/link";
import { Check, Minus } from "lucide-react";
import { Reveal } from "@/components/marketing/motion";
import { PLANS, PLAN_ORDER, type Feature } from "@/lib/billing/plans";
import { PlansGrid } from "./plans-grid";

export const metadata: Metadata = {
  title: "Pricing",
  description: "Start free with one client. Upgrade to verify meetings and send evidence-backed invoices. Month-to-month, cancel anytime.",
};

const ROWS: { label: string; value: (id: (typeof PLAN_ORDER)[number]) => string | boolean }[] = [
  { label: "Active clients", value: (id) => (Number.isFinite(PLANS[id].clientLimit) ? String(PLANS[id].clientLimit) : "Unlimited") },
  { label: "AI weekly reports", value: (id) => (Number.isFinite(PLANS[id].aiReportsPerMonth) ? `${PLANS[id].aiReportsPerMonth}/mo` : "Unlimited") },
  { label: "Cross-tool dashboard", value: () => true },
];
const FEATURE_ROWS: { label: string; f: Feature }[] = [
  { label: "White-label client portal", f: "client_portal" },
  { label: "Verified meeting ledger", f: "verified_ledger" },
  { label: "One-click client verification", f: "client_verification" },
  { label: "Evidence-backed invoices", f: "invoicing" },
  { label: "Client health radar", f: "retention_radar" },
  { label: "Custom portal domain", f: "custom_domain" },
  { label: "Remove Heldproof branding", f: "remove_branding" },
  { label: "API access", f: "api" },
  { label: "Priority support", f: "priority_support" },
];

const FAQ = [
  { q: "Is there really a free plan?", a: "Yes. One client, the cross-tool dashboard and one AI report a month, free forever. No card needed." },
  { q: "What happens after the trial?", a: "Paid plans start with a 14-day trial. If you don't pick a plan, you drop to Free. Your data stays put." },
  { q: "What counts as an active client?", a: "Any client that isn't archived. Archived clients keep their history and don't count toward your limit. Demo clients never count." },
  { q: "Can I change plans later?", a: "Anytime. Upgrades apply immediately and are prorated. Downgrades apply at the end of the billing period." },
  { q: "What if my payment fails?", a: "You get a 7-day grace period with everything working. After that the workspace becomes read-only until billing is fixed. We never delete your data for non-payment." },
  { q: "Do you offer setup help?", a: "Every plan includes a free setup call with the founder. We'll connect your tools and import your clients with you." },
];

function Cell({ v }: { v: string | boolean }) {
  if (v === true) return <Check className="mx-auto size-4 text-accent" aria-label="Included" />;
  if (v === false) return <Minus className="mx-auto size-4 text-muted-foreground/50" aria-label="Not included" />;
  return <span className="font-mono text-xs">{v}</span>;
}

export default function PricingPage() {
  return (
    <>
      <section className="relative overflow-hidden">
        <div className="bg-ledger-grid hp-mask-fade-b absolute inset-0 -z-10" aria-hidden />
        <div className="hp-glow absolute inset-0 -z-10" aria-hidden />
        <div className="mx-auto max-w-6xl px-4 pt-20 pb-16 sm:px-6">
          <div className="mx-auto max-w-2xl text-center">
            <h1 className="hp-rise text-4xl font-semibold tracking-tight text-balance sm:text-5xl">Simple pricing. Free until it pays for itself.</h1>
            <p className="hp-rise mt-5 text-pretty text-muted-foreground" style={{ animationDelay: "100ms" }}>
              Start free with one client. Pay when you start verifying meetings and invoicing with proof. Month-to-month, cancel anytime.
            </p>
          </div>
          <div className="hp-rise mt-10" style={{ animationDelay: "180ms" }}>
            <PlansGrid />
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 pb-24 sm:px-6">
        <Reveal>
          <h2 className="text-2xl font-semibold tracking-tight">Compare plans</h2>
          <div className="mt-6 overflow-x-auto rounded-2xl border bg-surface">
            <table className="w-full min-w-[640px] text-sm">
              <thead>
                <tr className="border-b">
                  <th className="px-5 py-4 text-left font-medium text-muted-foreground">Feature</th>
                  {PLAN_ORDER.map((id) => (
                    <th key={id} className="px-5 py-4 text-center font-medium">
                      {PLANS[id].name}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y">
                {ROWS.map((r) => (
                  <tr key={r.label}>
                    <td className="px-5 py-3">{r.label}</td>
                    {PLAN_ORDER.map((id) => (
                      <td key={id} className="px-5 py-3 text-center">
                        <Cell v={r.value(id)} />
                      </td>
                    ))}
                  </tr>
                ))}
                {FEATURE_ROWS.map((r) => (
                  <tr key={r.f}>
                    <td className="px-5 py-3">{r.label}</td>
                    {PLAN_ORDER.map((id) => (
                      <td key={id} className="px-5 py-3 text-center">
                        <Cell v={PLANS[id].features.includes(r.f)} />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Reveal>

        <div className="mt-20 grid gap-12 lg:grid-cols-[1fr_1.6fr]">
          <Reveal>
            <h2 className="text-2xl font-semibold tracking-tight">Pricing questions</h2>
            <p className="mt-3 text-pretty text-muted-foreground">
              Not sure which plan fits? <Link href="/signup" className="text-accent underline underline-offset-2">Start free</Link> and book a setup call from inside the app.
            </p>
          </Reveal>
          <div className="divide-y rounded-2xl border bg-surface">
            {FAQ.map((f) => (
              <details key={f.q} className="group px-6 py-5 [&_summary::-webkit-details-marker]:hidden">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-medium">
                  {f.q}
                  <span className="text-muted-foreground transition-transform duration-300 group-open:rotate-45" aria-hidden>
                    +
                  </span>
                </summary>
                <p className="mt-3 text-sm text-pretty text-muted-foreground">{f.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
