import Link from "next/link";
import { CheckCircle2 } from "lucide-react";
import { formatPercent } from "@/lib/utils";
import { requirePortal } from "@/server/auth";
import { getPortalHome } from "@/server/queries/portal";
import { EvidenceChips, When, Who } from "./meeting-bits";
import { ReviewButtons } from "./review";

export default async function PortalHome({ params }: PageProps<"/p/[agencySlug]/[clientSlug]">) {
  const { agencySlug, clientSlug } = await params;
  const ctx = await requirePortal(agencySlug, clientSlug);
  const { awaiting, upcoming, recent, stats } = await getPortalHome(ctx.client.id);
  const base = `/p/${agencySlug}/${clientSlug}`;
  const slugs = { agencySlug, clientSlug };
  const canReview = ctx.role === "approver";
  const month = new Intl.DateTimeFormat("en", { month: "long" }).format(new Date());

  const tiles = [
    { label: "Meetings booked", value: String(stats.booked) },
    { label: "Meetings held", value: String(stats.held) },
    { label: "Qualified", value: String(stats.verified) },
    {
      label: "Qualified rate",
      value: stats.qualifiedRate == null ? "–" : formatPercent(stats.qualifiedRate),
    },
  ];

  return (
    <div className="grid gap-8">
      <section aria-labelledby="month">
        <h1 id="month" className="text-xl font-semibold">
          {month} so far
        </h1>
        <dl className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {tiles.map((t) => (
            <div key={t.label} className="bg-surface rounded-xl border p-4">
              <dt className="text-muted-foreground text-xs">{t.label}</dt>
              <dd className="mt-1 font-mono text-2xl font-semibold">{t.value}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section aria-labelledby="review">
        <div className="flex items-baseline justify-between">
          <h2 id="review" className="font-semibold">
            Awaiting your review{" "}
            {awaiting.length > 0 && (
              <span
                className="ml-1 rounded-full px-2 py-0.5 text-xs text-white"
                style={{ background: "var(--brand)" }}
              >
                {awaiting.length}
              </span>
            )}
          </h2>
        </div>
        {awaiting.length === 0 ? (
          <div className="text-muted-foreground mt-3 flex items-center gap-3 rounded-xl border border-dashed p-5 text-sm">
            <CheckCircle2 className="text-status-verified size-5" aria-hidden /> You&apos;re all
            caught up. New meetings appear here after they happen.
          </div>
        ) : (
          <ul className="mt-3 grid gap-3">
            {awaiting.map((m) => (
              <li key={m.id} className="bg-surface rounded-xl border p-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <Who m={m} href={`${base}/meetings/${m.id}`} />
                  <When iso={m.scheduled_for} />
                </div>
                <p className="mt-3 text-sm">Did this meeting happen, and was it a good fit?</p>
                <div className="mt-3">
                  <ReviewButtons
                    slugs={slugs}
                    meetingId={m.id}
                    canReview={canReview}
                    allowDispute
                  />
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <div className="grid gap-8 lg:grid-cols-2">
        <section aria-labelledby="upcoming">
          <h2 id="upcoming" className="font-semibold">
            Upcoming
          </h2>
          {upcoming.length === 0 ? (
            <p className="text-muted-foreground mt-3 text-sm">No meetings booked yet.</p>
          ) : (
            <ul className="bg-surface mt-3 divide-y rounded-xl border">
              {upcoming.map((m) => (
                <li key={m.id} className="flex flex-wrap items-center justify-between gap-2 p-4">
                  <Who m={m} />
                  <When iso={m.scheduled_for} />
                </li>
              ))}
            </ul>
          )}
        </section>
        <section aria-labelledby="recent">
          <div className="flex items-baseline justify-between">
            <h2 id="recent" className="font-semibold">
              Recently qualified
            </h2>
            <Link
              href={`${base}/meetings?show=qualified`}
              className="text-muted-foreground hover:text-foreground text-sm"
            >
              See all
            </Link>
          </div>
          {recent.length === 0 ? (
            <p className="text-muted-foreground mt-3 text-sm">Nothing qualified yet.</p>
          ) : (
            <ul className="bg-surface mt-3 divide-y rounded-xl border">
              {recent.map((m) => (
                <li key={m.id} className="grid gap-2 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Who m={m} href={`${base}/meetings/${m.id}`} />
                    <When iso={m.scheduled_for} />
                  </div>
                  <EvidenceChips items={m.evidence ?? []} />
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
