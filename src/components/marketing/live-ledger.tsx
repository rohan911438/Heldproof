"use client";

import { useEffect, useReducer } from "react";
import { CalendarClock, CheckCircle2, Mic, Receipt, Video } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Illustrative, fictional data that animates a meeting through the ledger:
 * booked → held → client-verified → invoiced. Clearly labelled as a sample.
 */
type Stage = 0 | 1 | 2 | 3;
const STAGES = [
  { label: "Booked", icon: CalendarClock, cls: "bg-status-booked/10 text-status-booked border-status-booked/20" },
  { label: "Held", icon: Video, cls: "bg-status-held/10 text-status-held border-status-held/20" },
  { label: "Verified", icon: CheckCircle2, cls: "bg-status-verified/10 text-status-verified border-status-verified/25" },
  { label: "Invoiced", icon: Receipt, cls: "bg-foreground/5 text-foreground border-foreground/15" },
] as const;

const PEOPLE = [
  { name: "Maya Chen", role: "VP Sales", co: "Northwind", client: "Acme Data" },
  { name: "Leo Brandt", role: "Head of RevOps", co: "Fjord Labs", client: "Acme Data" },
  { name: "Ava Patel", role: "CRO", co: "Lumen Health", client: "Brightline" },
  { name: "Sam Okafor", role: "Founder", co: "Kiln Studio", client: "Brightline" },
  { name: "Nora Weiss", role: "Director of Sales", co: "Quarry Foods", client: "Fernway" },
  { name: "Iván Ruiz", role: "VP Growth", co: "Copper Capital", client: "Fernway" },
  { name: "Hana Sato", role: "COO", co: "Tidal Logistics", client: "Acme Data" },
  { name: "Omar Haddad", role: "CEO", co: "Meridian", client: "Brightline" },
];

type Row = { id: number; p: (typeof PEOPLE)[number]; stage: Stage; proof: boolean; time: string };
type State = { rows: Row[]; next: number; payable: number; tick: number };

const PRICE = 250;
const fmtTime = (i: number) => {
  const d = ["Mon", "Tue", "Wed", "Thu", "Fri"][i % 5];
  const h = 9 + ((i * 3) % 8);
  return `${d} ${String(h).padStart(2, "0")}:${i % 2 ? "30" : "00"}`;
};

function init(): State {
  const rows: Row[] = [
    { id: 3, p: PEOPLE[2]!, stage: 2, proof: true, time: fmtTime(3) },
    { id: 2, p: PEOPLE[1]!, stage: 1, proof: true, time: fmtTime(2) },
    { id: 1, p: PEOPLE[0]!, stage: 3, proof: true, time: fmtTime(1) },
  ];
  return { rows, next: 4, payable: PRICE * 2, tick: 0 };
}

function reducer(s: State): State {
  const tick = s.tick + 1;
  // Every 3rd tick a new booking arrives at the top; otherwise advance the oldest unfinished row.
  if (tick % 3 === 0) {
    const row: Row = { id: s.next, p: PEOPLE[s.next % PEOPLE.length]!, stage: 0, proof: false, time: fmtTime(s.next) };
    return { ...s, tick, next: s.next + 1, rows: [row, ...s.rows].slice(0, 5) };
  }
  const idx = [...s.rows].reverse().findIndex((r) => r.stage < 3);
  if (idx === -1) return { ...s, tick };
  const i = s.rows.length - 1 - idx;
  const rows = s.rows.slice();
  const r = rows[i]!;
  const stage = (r.stage + 1) as Stage;
  rows[i] = { ...r, stage, proof: r.proof || stage >= 1 };
  return { ...s, tick, rows, payable: s.payable + (stage === 2 ? PRICE : 0) };
}

export function LiveLedger({ className }: { className?: string }) {
  const [state, advance] = useReducer(reducer, undefined, init);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = setInterval(advance, 1700);
    return () => clearInterval(t);
  }, []);
  const verified = state.rows.filter((r) => r.stage >= 2).length;

  return (
    <div className={cn("relative overflow-hidden rounded-xl border bg-surface shadow-[0_30px_80px_-30px_rgba(0,0,0,0.25)]", className)}>
      {/* window chrome */}
      <div className="flex items-center gap-2 border-b bg-muted/40 px-4 py-2.5">
        <span className="flex gap-1.5" aria-hidden>
          <span className="size-2.5 rounded-full bg-foreground/15" />
          <span className="size-2.5 rounded-full bg-foreground/15" />
          <span className="size-2.5 rounded-full bg-foreground/15" />
        </span>
        <span className="ml-2 font-mono text-[11px] text-muted-foreground">app.heldproof.com/meetings</span>
        <span className="ml-auto inline-flex items-center gap-1.5 rounded-full border bg-surface px-2 py-0.5 font-mono text-[10px] text-muted-foreground">
          <span className="hp-pulse size-1.5 rounded-full bg-accent" /> live sample
        </span>
      </div>

      <div className="grid grid-cols-3 gap-px border-b bg-border text-left">
        {[
          { k: "Meetings this week", v: String(state.next - 1) },
          { k: "Client-verified", v: String(verified + Math.floor(state.tick / 4)) },
          { k: "Payable", v: `$${state.payable.toLocaleString("en-US")}` },
        ].map((s) => (
          <div key={s.k} className="bg-surface px-4 py-3">
            <p className="text-[11px] text-muted-foreground">{s.k}</p>
            <p key={s.v} className="hp-row-in mt-0.5 font-mono text-lg font-semibold tabular-nums">
              {s.v}
            </p>
          </div>
        ))}
      </div>

      <ul className="min-h-[306px] divide-y" aria-label="Sample meeting ledger" aria-live="off">
        {state.rows.map((r) => {
          const S = STAGES[r.stage];
          return (
            <li key={r.id} className="hp-row-in grid grid-cols-[1fr_auto] items-center gap-3 px-4 py-3 sm:grid-cols-[1.4fr_1fr_auto_auto]">
              <div className="min-w-0 text-left">
                <p className="truncate text-sm font-medium">{r.p.name}</p>
                <p className="truncate text-xs text-muted-foreground">
                  {r.p.role} · {r.p.co}
                </p>
              </div>
              <p className="hidden truncate text-left text-xs text-muted-foreground sm:block">
                {r.p.client} · <span className="font-mono">{r.time}</span>
              </p>
              <span className={cn("hidden items-center gap-1 text-xs sm:inline-flex", r.proof ? "text-status-verified" : "text-muted-foreground/60")}>
                <Mic className="size-3.5" aria-hidden />
                {r.proof ? "Recording" : "—"}
              </span>
              <span key={r.stage} className={cn("hp-tick inline-flex w-[104px] items-center justify-center gap-1 rounded-full border px-2 py-1 text-xs font-medium", S.cls)}>
                <S.icon className="size-3.5" aria-hidden />
                {S.label}
              </span>
            </li>
          );
        })}
      </ul>
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-10 bg-gradient-to-t from-surface to-transparent" aria-hidden />
    </div>
  );
}

/** Animated phone mock: a verification email where the client taps "Qualified". */
export function VerifyEmailDemo({ className }: { className?: string }) {
  const [phase, advance] = useReducer((p: number) => (p + 1) % 4, 0);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = setInterval(advance, 1500);
    return () => clearInterval(t);
  }, []);
  const tapped = phase >= 2;
  return (
    <div className={cn("mx-auto w-[260px] rounded-[2rem] border-[6px] border-foreground/90 bg-surface p-3 shadow-2xl", className)}>
      <div className="mx-auto mb-3 h-1.5 w-16 rounded-full bg-foreground/15" />
      <p className="text-[10px] text-muted-foreground">From: Your agency via Heldproof</p>
      <p className="mt-1 text-[13px] font-semibold leading-snug">Did your meeting with Maya Chen happen and was it a fit?</p>
      <div className="mt-3 rounded-lg border bg-muted/40 p-2.5 text-[11px]">
        <p className="font-medium">Maya Chen · VP Sales, Northwind</p>
        <p className="text-muted-foreground">Tue 3:00 PM · 30 min recording attached</p>
      </div>
      <div className="mt-3 grid grid-cols-2 gap-2">
        <span
          className={cn(
            "relative inline-flex h-8 items-center justify-center rounded-md text-[12px] font-medium transition-all duration-300",
            tapped ? "scale-95 bg-accent text-accent-foreground" : "bg-accent/90 text-accent-foreground",
          )}
        >
          Qualified
          {phase === 1 && <span className="hp-pulse absolute inset-0 rounded-md" aria-hidden />}
        </span>
        <span className="inline-flex h-8 items-center justify-center rounded-md border text-[12px]">Not a fit</span>
      </div>
      <div className={cn("mt-3 flex items-center gap-2 rounded-md bg-accent-soft px-2.5 py-2 text-[11px] text-status-verified transition-all duration-500", tapped ? "opacity-100" : "opacity-0")}>
        <CheckCircle2 className={cn("size-4", tapped && "hp-tick")} aria-hidden /> Verified. Thanks, Jane!
      </div>
      <p className="mt-3 text-center text-[10px] text-muted-foreground">No login. Auto-confirms after 3 days.</p>
    </div>
  );
}
