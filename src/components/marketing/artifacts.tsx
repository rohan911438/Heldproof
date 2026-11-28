import { CalendarDays, CheckCircle2, FileText, Mic, Paperclip, Video } from "lucide-react";
import { VerifyEmailDemo } from "./live-ledger";

/** Illustrative product artifacts for the lifecycle story (fictional sample data, server-rendered). */

function Frame({ label, children, tone = "booked" }: { label: string; children: React.ReactNode; tone?: "booked" | "held" | "verified" | "ink" }) {
  const dot = { booked: "bg-status-booked", held: "bg-status-held", verified: "bg-status-verified", ink: "bg-foreground" }[tone];
  return (
    <div className="relative rounded-2xl border bg-surface p-2 shadow-[0_1px_0_0_var(--border),0_30px_60px_-30px_color-mix(in_oklab,var(--foreground)_25%,transparent)]">
      <div className="flex items-center gap-2 px-3 py-2 font-mono text-[11px] text-muted-foreground">
        <span className={`size-1.5 rounded-full ${dot}`} aria-hidden /> {label}
      </div>
      <div className="rounded-xl border bg-background p-5">{children}</div>
    </div>
  );
}

export function CalendarArtifact() {
  return (
    <Frame label="calendar · invite accepted">
      <div className="flex gap-4">
        <div className="flex w-16 shrink-0 flex-col items-center rounded-lg border bg-surface py-2">
          <span className="font-mono text-[10px] text-status-danger uppercase">Tue</span>
          <span className="font-display text-4xl leading-none">18</span>
          <span className="text-[10px] text-muted-foreground">Nov</span>
        </div>
        <div className="min-w-0 flex-1">
          <p className="font-medium">Intro: Northwind × Acme Data</p>
          <p className="mt-0.5 flex items-center gap-1.5 text-sm text-muted-foreground">
            <CalendarDays className="size-3.5" aria-hidden /> 3:00 – 3:30 PM · Google Meet
          </p>
          <ul className="mt-4 grid gap-2 text-sm">
            {[
              ["Maya Chen", "VP Sales, Northwind", "Accepted"],
              ["Jane Doe", "Acme Data", "Accepted"],
            ].map(([n, r, s]) => (
              <li key={n} className="flex items-center gap-3">
                <span className="inline-flex size-7 items-center justify-center rounded-full bg-muted text-[11px] font-medium">{n!.split(" ").map((x) => x[0]).join("")}</span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate">{n}</span>
                  <span className="block truncate text-xs text-muted-foreground">{r}</span>
                </span>
                <span className="text-xs text-status-verified">{s}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
      <p className="mt-5 border-t pt-3 font-mono text-[11px] text-muted-foreground">Synced from Cal.com · campaign “Q4 RevOps leaders” · Smartlead</p>
    </Frame>
  );
}

const BARS = [8, 14, 22, 12, 28, 18, 34, 20, 26, 10, 30, 16, 24, 36, 14, 22, 28, 12, 18, 30, 24, 10, 20, 32, 16, 26, 12, 22, 18, 8];

export function RecordingArtifact() {
  return (
    <Frame label="fathom · recording processed" tone="held">
      <div className="flex items-center gap-3">
        <span className="inline-flex size-10 items-center justify-center rounded-full bg-status-held/10 text-status-held">
          <Video className="size-5" aria-hidden />
        </span>
        <div className="flex-1">
          <p className="font-medium">Northwind × Acme Data</p>
          <p className="text-sm text-muted-foreground">31 min · 2 of 2 attendees joined</p>
        </div>
        <span className="rounded-full border border-status-held/25 bg-status-held/10 px-2 py-0.5 text-xs font-medium text-status-held">Held</span>
      </div>
      <div className="mt-5 flex h-12 items-center gap-[3px]" aria-hidden>
        {BARS.map((h, i) => (
          <span key={i} className="flex-1 rounded-full bg-status-held/50" style={{ height: `${h + 6}px`, opacity: i < 19 ? 1 : 0.35 }} />
        ))}
      </div>
      <div className="mt-5 grid gap-2 text-sm">
        <p className="flex items-center gap-2">
          <Mic className="size-4 text-muted-foreground" aria-hidden /> Both speakers detected · 54% / 46% talk time
        </p>
        <p className="flex items-center gap-2">
          <FileText className="size-4 text-muted-foreground" aria-hidden /> Summary: budget confirmed, pilot in January
        </p>
      </div>
      <p className="mt-5 border-t pt-3 font-mono text-[11px] text-muted-foreground">Matched by attendee email within ±2h · evidence attached automatically</p>
    </Frame>
  );
}

export function VerifyArtifact() {
  return (
    <Frame label="client email · one tap" tone="verified">
      <div className="grid items-center gap-6 sm:grid-cols-[auto_1fr]">
        <VerifyEmailDemo className="shadow-xl" />
        <ul className="grid gap-3 text-sm">
          {["No login for your client", "Recording and attendees right there", "Reason captured when it's not a fit", "Silence auto-confirms after your window"].map((t) => (
            <li key={t} className="flex items-start gap-2">
              <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-status-verified" aria-hidden /> {t}
            </li>
          ))}
        </ul>
      </div>
    </Frame>
  );
}

export function InvoiceArtifact() {
  const lines: [string, string, string][] = [
    ["Maya Chen, Northwind", "Nov 18", "$250.00"],
    ["Leo Brandt, Fjord Labs", "Nov 20", "$250.00"],
    ["Hana Sato, Tidal Logistics", "Nov 24", "$250.00"],
  ];
  return (
    <Frame label="invoice · INV-2026-0042" tone="ink">
      <div className="flex items-start justify-between">
        <div>
          <p className="font-display text-3xl">Invoice</p>
          <p className="text-sm text-muted-foreground">Acme Data · November 2026</p>
        </div>
        <span className="rounded-full border px-2 py-0.5 text-xs">Due in 14 days</span>
      </div>
      <ul className="mt-5 divide-y text-sm">
        {lines.map(([who, d, amt]) => (
          <li key={who} className="flex items-center gap-3 py-2.5">
            <span className="min-w-0 flex-1 truncate">{who}</span>
            <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
              <Paperclip className="size-3" aria-hidden /> proof · {d}
            </span>
            <span className="font-mono">{amt}</span>
          </li>
        ))}
        <li className="flex items-center gap-3 py-2.5 text-muted-foreground">
          <span className="flex-1">1 disputed meeting</span>
          <span className="text-xs">held back until resolved</span>
          <span className="font-mono">$0.00</span>
        </li>
      </ul>
      <div className="mt-2 flex items-baseline justify-between border-t pt-4">
        <span className="text-sm">Total</span>
        <span className="font-display text-4xl">$750</span>
      </div>
      <p className="mt-5 border-t pt-3 font-mono text-[11px] text-muted-foreground">PDF with evidence appendix · CSV · shareable proof link</p>
    </Frame>
  );
}
