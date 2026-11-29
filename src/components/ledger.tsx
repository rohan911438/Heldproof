import {
  AlertTriangle,
  Ban,
  CalendarClock,
  CalendarX,
  CheckCircle2,
  CircleDashed,
  FileCheck2,
  FileText,
  Link2,
  Mic,
  Receipt,
  RotateCcw,
  ShieldCheck,
  StickyNote,
  Users,
  Video,
  XCircle,
  type LucideIcon,
} from "lucide-react";
import { Badge, type BadgeTone } from "@/components/ui/primitives";
import {
  STAGE_LABELS,
  displayStage,
  evidenceStrength,
  type BillingStatus,
  type MeetingState,
  type Stage,
} from "@/lib/ledger/transitions";
import { cn } from "@/lib/utils";

const STAGE_STYLE: Record<Stage, { tone: BadgeTone; icon: LucideIcon }> = {
  booked: { tone: "booked", icon: CalendarClock },
  rescheduled: { tone: "neutral", icon: RotateCcw },
  cancelled: { tone: "neutral", icon: Ban },
  no_show: { tone: "warning", icon: CalendarX },
  held: { tone: "held", icon: Video },
  client_verified: { tone: "verified", icon: CheckCircle2 },
  not_qualified: { tone: "warning", icon: XCircle },
  disputed: { tone: "danger", icon: AlertTriangle },
  payable: { tone: "verified", icon: ShieldCheck },
  invoiced: { tone: "accent", icon: Receipt },
  paid: { tone: "accent", icon: FileCheck2 },
};

export function StageBadge({
  state,
  billing = "pending",
  className,
}: {
  state: MeetingState;
  billing?: BillingStatus;
  className?: string;
}) {
  const stage = displayStage(state, billing);
  const s = STAGE_STYLE[stage];
  return (
    <Badge tone={s.tone} className={className}>
      <s.icon aria-hidden />
      {STAGE_LABELS[stage]}
    </Badge>
  );
}

export const EVIDENCE_ICONS: Record<string, LucideIcon> = {
  recording: Mic,
  transcript: FileText,
  calendar_event: CalendarClock,
  attendance: Users,
  note: StickyNote,
  file: FileText,
  email: FileText,
  link: Link2,
};

export function EvidenceStrength({ kinds, compact }: { kinds: string[]; compact?: boolean }) {
  const strength = evidenceStrength(kinds);
  const label = strength === "none" ? "No proof" : strength === "weak" ? "Some proof" : "Strong proof";
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 text-xs",
        strength === "strong" && "text-status-verified",
        strength === "weak" && "text-status-warning",
        strength === "none" && "text-muted-foreground",
      )}
      title={`${label}${kinds.length ? `: ${kinds.join(", ")}` : ""}`}
    >
      <span className="flex gap-0.5" aria-hidden>
        {[0, 1, 2].map((i) => (
          <span
            key={i}
            className={cn(
              "h-2.5 w-1 rounded-full bg-current",
              (strength === "none" || (strength === "weak" && i > 0)) && "opacity-20",
            )}
          />
        ))}
      </span>
      {!compact && label}
      {compact && <span className="sr-only">{label}</span>}
    </span>
  );
}

export type TimelineEntry = {
  id: string | number;
  at: string;
  title: string;
  actor: string;
  note?: string | null;
  tone?: "default" | "verified" | "warning" | "danger";
};

export function Timeline({ entries, timeZone }: { entries: TimelineEntry[]; timeZone?: string }) {
  if (entries.length === 0) {
    return <p className="text-sm text-muted-foreground">No history yet.</p>;
  }
  return (
    <ol className="relative grid gap-4 border-l pl-5">
      {entries.map((e) => (
        <li key={e.id} className="relative">
          <span
            aria-hidden
            className={cn(
              "absolute top-1.5 -left-[25px] size-2.5 rounded-full border-2 border-background bg-muted-foreground",
              e.tone === "verified" && "bg-status-verified",
              e.tone === "warning" && "bg-status-warning",
              e.tone === "danger" && "bg-status-danger",
            )}
          />
          <p className="text-sm">
            <span className="font-medium">{e.title}</span>
            <span className="text-muted-foreground"> · {e.actor}</span>
          </p>
          <p className="font-mono text-[11px] text-muted-foreground">
            {new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeStyle: "short", timeZone }).format(new Date(e.at))}
          </p>
          {e.note && <p className="mt-1 rounded-md bg-muted/60 px-2.5 py-1.5 text-[13px] text-pretty">{e.note}</p>}
        </li>
      ))}
    </ol>
  );
}

/** A "?" mark with a native tooltip and screen-reader text. Not a button, so it can sit inside links. */
export function HelpMark({ text }: { text: string }) {
  return (
    <span title={text} className="inline-flex size-3.5 cursor-help items-center justify-center rounded-full border text-[9px] leading-none text-muted-foreground">
      <span aria-hidden>?</span>
      <span className="sr-only">{text}</span>
    </span>
  );
}

export function StatCard({
  label,
  help,
  value,
  delta,
  hint,
  href,
  tone,
}: {
  label: string;
  help?: string;
  value: React.ReactNode;
  delta?: { value: number | null; goodWhenUp?: boolean; suffix?: string } | null;
  hint?: string;
  href?: string;
  tone?: "default" | "verified";
}) {
  const content = (
    <>
      <p className="flex items-center gap-1.5 text-[13px] text-muted-foreground">
        {label}
        {help && <HelpMark text={help} />}
      </p>
      <p className={cn("mt-1.5 font-mono text-2xl font-semibold tracking-tight tabular-nums", tone === "verified" && "text-status-verified")}>
        {value}
      </p>
      <div className="mt-1 flex min-h-4 items-center gap-2 text-xs">
        {delta && delta.value !== null && Number.isFinite(delta.value) ? (
          <span
            className={cn(
              "font-mono tabular-nums",
              delta.value === 0
                ? "text-muted-foreground"
                : (delta.value > 0) === (delta.goodWhenUp ?? true)
                  ? "text-status-verified"
                  : "text-status-danger",
            )}
          >
            {delta.value > 0 ? "▲" : delta.value < 0 ? "▼" : "■"} {Math.abs(delta.value).toFixed(0)}
            {delta.suffix ?? "%"}
          </span>
        ) : null}
        {hint && <span className="text-muted-foreground">{hint}</span>}
      </div>
    </>
  );
  const cls = "block rounded-lg border bg-surface p-4 transition-colors";
  return href ? (
    <a href={href} className={cn(cls, "hover:border-foreground/20 hover:bg-muted/40")}>
      {content}
    </a>
  ) : (
    <div className={cls}>{content}</div>
  );
}

export function EmptyDot() {
  return <CircleDashed className="size-4 text-muted-foreground" aria-hidden />;
}
