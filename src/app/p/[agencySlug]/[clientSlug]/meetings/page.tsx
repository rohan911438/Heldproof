import Link from "next/link";
import { requirePortal } from "@/server/auth";
import { listPortalMeetings } from "@/server/queries/portal";
import { cn } from "@/lib/utils";
import { StatePill, When, Who } from "../meeting-bits";

const FILTERS = [
  { id: "all", label: "All" },
  { id: "review", label: "To review" },
  { id: "upcoming", label: "Upcoming" },
  { id: "qualified", label: "Qualified" },
] as const;
type Filter = (typeof FILTERS)[number]["id"];

export default async function PortalMeetings({
  params,
  searchParams,
}: PageProps<"/p/[agencySlug]/[clientSlug]/meetings">) {
  const { agencySlug, clientSlug } = await params;
  const sp = await searchParams;
  const ctx = await requirePortal(agencySlug, clientSlug);
  const show: Filter = FILTERS.some((f) => f.id === sp.show) ? (sp.show as Filter) : "all";
  const meetings = await listPortalMeetings(ctx.client.id, show);
  const base = `/p/${agencySlug}/${clientSlug}`;

  return (
    <div className="grid gap-4">
      <h1 className="text-xl font-semibold">Meetings</h1>
      <div
        className="flex [scrollbar-width:none] gap-1.5 overflow-x-auto"
        role="tablist"
        aria-label="Filter meetings"
      >
        {FILTERS.map((f) => (
          <Link
            key={f.id}
            role="tab"
            aria-selected={show === f.id}
            href={f.id === "all" ? `${base}/meetings` : `${base}/meetings?show=${f.id}`}
            className={cn(
              "inline-flex min-h-9 items-center rounded-full border px-3 text-sm whitespace-nowrap",
              show === f.id
                ? "border-foreground bg-foreground text-background"
                : "bg-surface hover:bg-muted",
            )}
          >
            {f.label}
          </Link>
        ))}
      </div>
      {meetings.length === 0 ? (
        <p className="text-muted-foreground rounded-xl border border-dashed p-6 text-center text-sm">
          No meetings here yet.
        </p>
      ) : (
        <ul className="bg-surface divide-y rounded-xl border">
          {meetings.map((m) => (
            <li key={m.id}>
              <Link
                href={`${base}/meetings/${m.id}`}
                className="hover:bg-muted/40 flex flex-wrap items-center justify-between gap-2 p-4"
              >
                <Who m={m} />
                <div className="flex items-center gap-3">
                  <When iso={m.scheduled_for} />
                  <StatePill state={m.state} />
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
