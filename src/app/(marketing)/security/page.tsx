import type { Metadata } from "next";
import Link from "next/link";
import { Database, FileLock2, History, KeyRound, ServerCog, Sparkles, Trash2, UserCheck } from "lucide-react";
import { Reveal } from "@/components/marketing/motion";

export const metadata: Metadata = {
  title: "Security",
  description: "How Heldproof isolates, encrypts and audits your agency's data.",
};

const ITEMS = [
  { icon: Database, t: "Tenant isolation in the database", d: "Every table has Postgres row-level security. A query from one agency physically can't return another agency's rows, even if application code has a bug." },
  { icon: KeyRound, t: "Encrypted credentials", d: "API keys for your sending tools are encrypted with AES-256-GCM before storage, kept in a table no user role can read, and only decrypted server-side when syncing." },
  { icon: History, t: "Append-only audit trail", d: "Every meeting status change records who did it, when, from where and why. The audit table rejects updates and deletes at the database level." },
  { icon: UserCheck, t: "Least-privilege roles", d: "Owners, admins and members inside the agency; approvers and viewers on the client side. Client users only ever see their own company." },
  { icon: FileLock2, t: "Private evidence storage", d: "Uploaded files live in private buckets and are served through short-lived signed links." },
  { icon: Sparkles, t: "No AI training on your data", d: "AI report drafts are generated from aggregated numbers. Your data is never used to train models." },
  { icon: Trash2, t: "Export and deletion", d: "Export everything as CSV at any time. Delete your workspace and data is purged within 30 days." },
  { icon: ServerCog, t: "Modern infrastructure", d: "Hosted on Cloudflare's network with TLS everywhere; database on Supabase with daily backups." },
];

export default function SecurityPage() {
  return (
    <>
      <section className="relative overflow-hidden">
        <div className="bg-ledger-grid hp-mask-fade-b absolute inset-0 -z-10" aria-hidden />
        <div className="hp-glow absolute inset-0 -z-10" aria-hidden />
        <div className="mx-auto max-w-3xl px-4 pt-20 pb-14 text-center sm:px-6">
          <p className="hp-rise font-mono text-xs tracking-wider text-accent uppercase">Security</p>
          <h1 className="hp-rise mt-3 text-4xl font-semibold tracking-tight text-balance sm:text-5xl" style={{ animationDelay: "80ms" }}>
            Proof only works if the ledger can be trusted.
          </h1>
          <p className="hp-rise mt-5 text-pretty text-muted-foreground" style={{ animationDelay: "160ms" }}>
            You&apos;re trusting us with your clients and their prospects. Here&apos;s exactly how we protect that data.
          </p>
        </div>
      </section>
      <section className="mx-auto max-w-6xl px-4 pb-24 sm:px-6">
        <div className="grid gap-5 md:grid-cols-2">
          {ITEMS.map((it, i) => (
            <Reveal key={it.t} delay={(i % 2) * 80} className="flex gap-4 rounded-2xl border bg-surface p-6">
              <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-lg bg-accent-soft">
                <it.icon className="size-5 text-accent" aria-hidden />
              </span>
              <div>
                <h2 className="font-medium">{it.t}</h2>
                <p className="mt-1.5 text-sm text-pretty text-muted-foreground">{it.d}</p>
              </div>
            </Reveal>
          ))}
        </div>
        <Reveal className="mt-12 rounded-2xl border bg-surface p-6 text-sm text-muted-foreground">
          Found a vulnerability? Email <a href="mailto:security@heldproof.com" className="text-accent underline underline-offset-2">security@heldproof.com</a>. See also our{" "}
          <Link href="/legal/dpa" className="text-accent underline underline-offset-2">DPA</Link> and{" "}
          <Link href="/legal/subprocessors" className="text-accent underline underline-offset-2">sub-processors</Link>.
        </Reveal>
      </section>
    </>
  );
}
