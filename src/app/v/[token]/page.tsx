import type { Metadata } from "next";
import Link from "next/link";
import { CheckCircle2, Clock, Link2, Mic, Undo2, XCircle } from "lucide-react";
import { NOT_QUALIFIED_REASONS, NOT_QUALIFIED_REASON_LABELS } from "@/lib/ledger/transitions";
import { formatDateTime } from "@/lib/utils";
import { canUndo, loadLink, type LinkMeeting } from "@/server/verify-link";
import { submitAnswer, undoAnswer } from "./actions";

export const metadata: Metadata = {
  title: "Review meeting",
  robots: { index: false, follow: false },
};
export const dynamic = "force-dynamic";

function Shell({ meeting, children }: { meeting: LinkMeeting | null; children: React.ReactNode }) {
  const brand = meeting?.agency;
  return (
    <main
      className="bg-background min-h-dvh px-4 py-8"
      style={
        brand ? ({ ["--brand" as string]: brand.brand_color } as React.CSSProperties) : undefined
      }
    >
      <div className="mx-auto max-w-md">
        <div className="mb-6 flex items-center gap-2.5">
          {brand?.logo_url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={brand.logo_url} alt="" className="size-8 rounded-md object-contain" />
          ) : (
            <span
              className="inline-flex size-8 items-center justify-center rounded-md text-sm font-semibold text-white"
              style={{ background: brand?.brand_color ?? "#0f7a52" }}
            >
              {(brand?.name ?? "H").slice(0, 1)}
            </span>
          )}
          <span className="font-medium">{brand?.name ?? "Heldproof"}</span>
        </div>
        {children}
        <p className="text-muted-foreground mt-10 text-center text-xs">Verified with Heldproof</p>
      </div>
    </main>
  );
}

function MeetingCard({ m }: { m: LinkMeeting }) {
  return (
    <div className="bg-surface rounded-xl border p-4">
      <p className="text-base font-semibold">{m.lead?.full_name || m.lead?.email}</p>
      <p className="text-muted-foreground text-sm">
        {[m.lead?.title, m.lead?.company].filter(Boolean).join(" · ")}
      </p>
      <p className="text-muted-foreground mt-2 inline-flex items-center gap-1.5 font-mono text-xs">
        <Clock className="size-3.5" aria-hidden />{" "}
        {formatDateTime(m.scheduled_for, m.agency?.timezone)}
      </p>
      {m.evidence.length > 0 && (
        <ul className="mt-3 grid gap-1.5">
          {m.evidence.slice(0, 3).map((e, i) => (
            <li key={i} className="flex items-center gap-2 text-sm">
              {e.kind === "recording" ? (
                <Mic className="text-status-verified size-4" aria-hidden />
              ) : (
                <Link2 className="text-muted-foreground size-4" aria-hidden />
              )}
              {e.url ? (
                <a
                  href={e.url}
                  target="_blank"
                  rel="noreferrer"
                  className="underline underline-offset-2"
                >
                  {e.title || e.kind.replace("_", " ")}
                </a>
              ) : (
                <span>{e.title || e.kind.replace("_", " ")}</span>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

const btn =
  "inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-lg px-4 text-base font-medium transition-transform active:scale-[0.98]";

export default async function VerifyPage({ params, searchParams }: PageProps<"/v/[token]">) {
  const { token } = await params;
  const sp = await searchParams;
  const state = await loadLink(token);
  const portal =
    state.meeting?.agency && state.meeting.client
      ? `/p/${state.meeting.agency.slug}/${state.meeting.client.slug}`
      : "/login";
  const submit = submitAnswer.bind(null, token);
  const undo = undoAnswer.bind(null, token);

  if (state.status === "invalid" || state.status === "expired") {
    return (
      <Shell meeting={state.meeting}>
        <h1 className="text-xl font-semibold">
          {state.status === "expired" ? "This link has expired" : "This link isn't valid"}
        </h1>
        <p className="text-muted-foreground mt-2">
          For security, review links work for 7 days. You can still review the meeting by logging in
          to your portal.
        </p>
        <Link href={portal} className={`${btn} bg-foreground text-background mt-6`}>
          Log in to review
        </Link>
      </Shell>
    );
  }

  if (state.status === "used") {
    const m = state.meeting;
    const undoable = canUndo(state);
    const qualified = state.action === "qualified";
    if (state.action === "superseded") {
      return (
        <Shell meeting={m}>
          <h1 className="text-xl font-semibold">Already reviewed</h1>
          <p className="text-muted-foreground mt-2">
            Someone on your team already reviewed this meeting. Thanks!
          </p>
          <Link href={portal} className={`${btn} bg-surface mt-6 border`}>
            Open your portal
          </Link>
        </Shell>
      );
    }
    return (
      <Shell meeting={m}>
        {sp.undo === "failed" && (
          <p
            role="alert"
            className="border-status-danger/30 bg-status-danger/5 text-status-danger mb-4 rounded-lg border px-3 py-2 text-sm"
          >
            That couldn&apos;t be undone (the 10-minute window may have passed). Log in to your
            portal to raise a dispute instead.
          </p>
        )}
        <div className="hp-rise text-center">
          {qualified ? (
            <CheckCircle2 className="hp-tick text-status-verified mx-auto size-14" aria-hidden />
          ) : (
            <XCircle className="hp-tick text-status-warning mx-auto size-14" aria-hidden />
          )}
          <h1 className="mt-4 text-2xl font-semibold">
            {qualified ? "Thanks, marked as qualified" : "Thanks, marked as not a fit"}
          </h1>
          <p className="text-muted-foreground mt-2">
            {qualified
              ? `${m?.agency?.name ?? "Your agency"} has been notified.`
              : "Your feedback helps them target better prospects."}
          </p>
        </div>
        {m && (
          <div className="mt-6">
            <MeetingCard m={m} />
          </div>
        )}
        {undoable && (
          <form action={undo} className="mt-4">
            <button className={`${btn} bg-surface border text-sm`}>
              <Undo2 className="size-4" aria-hidden /> Undo (available for 10 minutes)
            </button>
          </form>
        )}
        <Link
          href={portal}
          className="text-muted-foreground mt-4 block text-center text-sm underline underline-offset-2"
        >
          See all meetings in your portal
        </Link>
      </Shell>
    );
  }

  const m = state.meeting as LinkMeeting;
  const wantsNo = sp.a === "not_qualified";
  return (
    <Shell meeting={m}>
      {sp.error === "failed" && (
        <p
          role="alert"
          className="border-status-danger/30 bg-status-danger/5 text-status-danger mb-4 rounded-lg border px-3 py-2 text-sm"
        >
          We couldn&apos;t save your answer. Please try again, or log in to your portal to review
          it.
        </p>
      )}
      {sp.undone && (
        <p className="bg-muted mb-4 rounded-lg px-3 py-2 text-sm">
          Your answer was undone. You can review it again below.
        </p>
      )}
      <h1 className="text-xl font-semibold text-balance">
        {wantsNo ? "What didn't fit?" : "Did this meeting happen, and was it a fit?"}
      </h1>
      <div className="mt-4">
        <MeetingCard m={m} />
      </div>

      {wantsNo ? (
        <form action={submit} className="mt-5 grid gap-3">
          <input type="hidden" name="action" value="not_qualified" />
          {sp.error === "reason" && (
            <p className="text-status-danger text-sm">Please pick a reason.</p>
          )}
          <fieldset className="grid gap-2">
            <legend className="sr-only">Reason</legend>
            {NOT_QUALIFIED_REASONS.map((r) => (
              <label
                key={r}
                className="bg-surface has-[:checked]:border-foreground has-[:checked]:bg-muted flex min-h-12 cursor-pointer items-center gap-3 rounded-lg border px-4 text-sm"
              >
                <input
                  type="radio"
                  name="reason"
                  value={r}
                  required
                  className="size-4 accent-[var(--brand,var(--accent))]"
                />
                {NOT_QUALIFIED_REASON_LABELS[r]}
              </label>
            ))}
          </fieldset>
          <label className="grid gap-1.5 text-sm">
            <span>Anything else? (optional)</span>
            <textarea
              name="note"
              maxLength={1000}
              rows={3}
              className="bg-surface rounded-lg border px-3 py-2 text-base"
            />
          </label>
          <button className={`${btn} bg-foreground text-background`}>Send feedback</button>
          <Link
            href={`/v/${token}`}
            className="text-muted-foreground text-center text-sm underline underline-offset-2"
          >
            Actually, it was a fit
          </Link>
        </form>
      ) : (
        <div className="mt-5 grid gap-3">
          <form action={submit}>
            <input type="hidden" name="action" value="qualified" />
            <button
              className={`${btn} text-white`}
              style={{ background: m.agency?.brand_color ?? "var(--accent)" }}
            >
              <CheckCircle2 className="size-5" aria-hidden /> Yes, qualified
            </button>
          </form>
          <Link href={`/v/${token}?a=not_qualified`} className={`${btn} bg-surface border`}>
            <XCircle className="size-5" aria-hidden /> Not a fit
          </Link>
          <p className="text-muted-foreground text-center text-xs">
            No login needed. If you don&apos;t answer, it&apos;s confirmed automatically after a few
            days.
          </p>
        </div>
      )}
    </Shell>
  );
}
