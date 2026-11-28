import Link from "next/link";
import { Clock, Link2, Mic, FileText } from "lucide-react";
import { CLIENT_STATE_LABEL, type PortalMeeting } from "@/server/queries/portal";
import { cn, formatDateTime } from "@/lib/utils";

const TONE: Record<string, string> = {
  booked: "bg-muted text-muted-foreground",
  held: "bg-status-warning/10 text-status-warning",
  client_verified: "bg-status-verified/10 text-status-verified",
  not_qualified: "bg-muted text-muted-foreground",
  disputed: "bg-status-danger/10 text-status-danger",
  no_show: "bg-muted text-muted-foreground",
  cancelled: "bg-muted text-muted-foreground",
  rescheduled: "bg-muted text-muted-foreground",
};

export function StatePill({ state }: { state: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium",
        TONE[state],
      )}
    >
      {CLIENT_STATE_LABEL[state] ?? state}
    </span>
  );
}

export function Who({ m, href }: { m: PortalMeeting; href?: string }) {
  const name = m.lead?.full_name || m.lead?.email || m.title || "Meeting";
  return (
    <div className="min-w-0">
      {href ? (
        <Link href={href} className="font-medium hover:underline">
          {name}
        </Link>
      ) : (
        <p className="font-medium">{name}</p>
      )}
      <p className="text-muted-foreground truncate text-sm">
        {[m.lead?.title, m.lead?.company].filter(Boolean).join(" · ") || m.lead?.email}
      </p>
    </div>
  );
}

export function When({ iso, tz }: { iso: string; tz?: string }) {
  return (
    <span className="text-muted-foreground inline-flex items-center gap-1.5 font-mono text-xs">
      <Clock className="size-3.5" aria-hidden /> {formatDateTime(iso, tz)}
    </span>
  );
}

const EV_ICON = { recording: Mic, transcript: FileText } as Record<string, typeof Mic>;

export function EvidenceChips({
  items,
}: {
  items: { kind: string; title: string | null; url: string | null }[];
}) {
  if (!items.length) return null;
  return (
    <ul className="flex flex-wrap gap-1.5">
      {items.slice(0, 4).map((e, i) => {
        const Icon = EV_ICON[e.kind] ?? Link2;
        const label = e.title || e.kind.replaceAll("_", " ");
        return (
          <li key={i}>
            {e.url ? (
              <a
                href={e.url}
                target="_blank"
                rel="noreferrer"
                className="bg-surface hover:bg-muted inline-flex items-center gap-1 rounded-md border px-2 py-1 text-xs"
              >
                <Icon className="size-3.5" aria-hidden /> {label}
              </a>
            ) : (
              <span className="bg-surface inline-flex items-center gap-1 rounded-md border px-2 py-1 text-xs">
                <Icon className="size-3.5" aria-hidden /> {label}
              </span>
            )}
          </li>
        );
      })}
    </ul>
  );
}
