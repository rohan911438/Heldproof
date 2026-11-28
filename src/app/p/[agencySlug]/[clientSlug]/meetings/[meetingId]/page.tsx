import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ExternalLink } from "lucide-react";
import { NOT_QUALIFIED_REASON_LABELS, type NotQualifiedReason } from "@/lib/ledger/transitions";
import { formatDateTime } from "@/lib/utils";
import { requirePortal } from "@/server/auth";
import { CLIENT_STATE_LABEL, getPortalMeeting } from "@/server/queries/portal";
import { EvidenceChips, StatePill, When } from "../../meeting-bits";
import { DisputeLater, ReplyForm, ReviewButtons } from "../../review";

const HISTORY_LABEL: Record<string, string> = {
  ...CLIENT_STATE_LABEL,
  booked: "Meeting booked",
  held: "Meeting happened",
  client_verified: "Marked as qualified",
  disputed: "Dispute opened",
};
const ACTOR: Record<string, string> = {
  client_user: "You",
  agency_user: "Agency",
  system: "Automatic",
  integration: "Booking tool",
};

export default async function PortalMeetingPage({
  params,
}: PageProps<"/p/[agencySlug]/[clientSlug]/meetings/[meetingId]">) {
  const { agencySlug, clientSlug, meetingId } = await params;
  if (!/^[0-9a-f-]{36}$/.test(meetingId)) notFound();
  const ctx = await requirePortal(agencySlug, clientSlug);
  const data = await getPortalMeeting(ctx.client.id, meetingId);
  if (!data) notFound();
  const { meeting: m, events, dispute } = data;
  const base = `/p/${agencySlug}/${clientSlug}`;
  const slugs = { agencySlug, clientSlug };
  const canReview = ctx.role === "approver";
  const comments = (dispute?.dispute_comments ?? []) as {
    id: string;
    author_type: string;
    body: string;
    created_at: string;
  }[];

  return (
    <div className="mx-auto grid max-w-2xl gap-6">
      <Link
        href={`${base}/meetings`}
        className="text-muted-foreground hover:text-foreground inline-flex items-center gap-1.5 text-sm"
      >
        <ArrowLeft className="size-4" aria-hidden /> All meetings
      </Link>

      <section className="bg-surface rounded-xl border p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-xl font-semibold">
              {m.lead?.full_name || m.lead?.email || m.title}
            </h1>
            <p className="text-muted-foreground">
              {[m.lead?.title, m.lead?.company].filter(Boolean).join(" · ")}
            </p>
          </div>
          <StatePill state={m.state} />
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-4">
          <When iso={m.scheduled_for} />
          {m.duration_minutes && (
            <span className="text-muted-foreground font-mono text-xs">
              {m.duration_minutes} min
            </span>
          )}
          {m.lead?.linkedin_url && (
            <a
              href={m.lead.linkedin_url}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 text-xs underline underline-offset-2"
            >
              LinkedIn <ExternalLink className="size-3" aria-hidden />
            </a>
          )}
        </div>
        {(m.evidence?.length ?? 0) > 0 && (
          <div className="mt-4">
            <p className="text-muted-foreground mb-1.5 text-xs font-medium">Proof it happened</p>
            <EvidenceChips items={m.evidence ?? []} />
          </div>
        )}
        {m.state === "not_qualified" && m.not_qualified_reason && (
          <p className="mt-4 text-sm">
            Reason: {NOT_QUALIFIED_REASON_LABELS[m.not_qualified_reason as NotQualifiedReason]}
          </p>
        )}
      </section>

      {m.state === "held" && (
        <section className="bg-surface rounded-xl border p-5">
          <h2 className="font-semibold">Was this a good meeting?</h2>
          <p className="text-muted-foreground mt-1 text-sm">
            If you don&apos;t answer, it&apos;s confirmed automatically after a few days.
          </p>
          <div className="mt-4">
            <ReviewButtons slugs={slugs} meetingId={m.id} canReview={canReview} allowDispute />
          </div>
        </section>
      )}
      {m.state === "client_verified" && canReview && (
        <div>
          <DisputeLater slugs={slugs} meetingId={m.id} />
        </div>
      )}

      {dispute && (
        <section className="border-status-danger/30 bg-surface rounded-xl border p-5">
          <h2 className="font-semibold">Discussion</h2>
          <ul className="mt-3 grid gap-3">
            {comments.map((c) => (
              <li key={c.id} className="bg-muted/50 rounded-lg p-3 text-sm">
                <p className="text-muted-foreground mb-1 text-xs">
                  {ACTOR[c.author_type] ?? "Agency"} · {formatDateTime(c.created_at)}
                </p>
                <p className="whitespace-pre-wrap">{c.body}</p>
              </li>
            ))}
          </ul>
          {canReview && (
            <div className="mt-3">
              <ReplyForm slugs={slugs} disputeId={dispute.id} />
            </div>
          )}
        </section>
      )}

      <section>
        <h2 className="mb-3 font-semibold">History</h2>
        <ol className="grid gap-3 border-l pl-4">
          {events.map((e) => (
            <li key={e.id} className="text-sm">
              <p>
                {e.action === "created"
                  ? "Meeting booked"
                  : e.metadata && typeof e.metadata === "object" && "undo" in e.metadata
                    ? "Review undone"
                    : (HISTORY_LABEL[e.to_state ?? ""] ?? e.to_state)}
                <span className="text-muted-foreground"> · {ACTOR[e.actor_type] ?? "Agency"}</span>
              </p>
              <p className="text-muted-foreground font-mono text-xs">
                {formatDateTime(e.created_at)}
              </p>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
