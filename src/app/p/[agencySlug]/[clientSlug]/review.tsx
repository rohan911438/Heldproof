"use client";

import { useState, useTransition } from "react";
import { Check, MessageSquareWarning, Undo2, X } from "lucide-react";
import { toast } from "sonner";
import {
  NOT_QUALIFIED_REASONS,
  NOT_QUALIFIED_REASON_LABELS,
  type NotQualifiedReason,
} from "@/lib/ledger/transitions";
import { cn } from "@/lib/utils";
import { addPortalComment, reviewMeeting, undoReview } from "./actions";

type Slugs = { agencySlug: string; clientSlug: string };
const big =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-lg px-4 text-sm font-medium transition active:scale-[0.98] disabled:opacity-60";

export function ReviewButtons({
  slugs,
  meetingId,
  canReview,
  allowDispute = false,
}: {
  slugs: Slugs;
  meetingId: string;
  canReview: boolean;
  allowDispute?: boolean;
}) {
  const [mode, setMode] = useState<"idle" | "no" | "dispute">("idle");
  const [reason, setReason] = useState<NotQualifiedReason | null>(null);
  const [note, setNote] = useState("");
  const [pending, startTransition] = useTransition();

  if (!canReview)
    return <p className="text-muted-foreground text-xs">Only approvers can review meetings.</p>;

  function send(input: Parameters<typeof reviewMeeting>[1]) {
    startTransition(async () => {
      const r = await reviewMeeting(slugs, input);
      if (!r.ok) {
        toast.error(r.error);
        return;
      }
      if (input.decision === "dispute") {
        toast.success(r.message);
        return;
      }
      toast.success(r.message, {
        duration: 10_000,
        action: {
          label: "Undo",
          onClick: async () => {
            const u = await undoReview(slugs, meetingId);
            if (u.ok) toast.success("Undone");
            else toast.error(u.error);
          },
        },
      });
    });
  }

  if (mode === "no" || mode === "dispute") {
    return (
      <div className="grid gap-3">
        {mode === "no" ? (
          <fieldset className="grid gap-1.5 sm:grid-cols-2">
            <legend className="mb-1.5 text-sm font-medium">What didn&apos;t fit?</legend>
            {NOT_QUALIFIED_REASONS.map((r) => (
              <button
                key={r}
                type="button"
                aria-pressed={reason === r}
                onClick={() => setReason(r)}
                className={cn(
                  "min-h-11 rounded-lg border px-3 text-left text-sm transition",
                  reason === r
                    ? "border-foreground bg-muted font-medium"
                    : "bg-surface hover:bg-muted/60",
                )}
              >
                {NOT_QUALIFIED_REASON_LABELS[r]}
              </button>
            ))}
          </fieldset>
        ) : (
          <p className="text-sm font-medium">What&apos;s wrong with this meeting?</p>
        )}
        <textarea
          aria-label={mode === "no" ? "Anything else (optional)" : "Explain the problem"}
          placeholder={
            mode === "no"
              ? "Anything else? (optional)"
              : "e.g. This person never showed up / the call was with someone else"
          }
          value={note}
          onChange={(e) => setNote(e.target.value)}
          rows={2}
          maxLength={2000}
          className="bg-surface rounded-lg border px-3 py-2 text-sm"
        />
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={pending || (mode === "no" ? !reason : note.trim().length < 5)}
            onClick={() =>
              send(
                mode === "no"
                  ? { decision: "not_qualified", meetingId, reason: reason!, note }
                  : { decision: "dispute", meetingId, note },
              )
            }
            className={cn(big, "bg-foreground text-background")}
          >
            {mode === "no" ? "Send feedback" : "Send to agency"}
          </button>
          <button
            type="button"
            onClick={() => setMode("idle")}
            className={cn(big, "text-muted-foreground hover:text-foreground")}
          >
            Back
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-wrap gap-2">
      <button
        type="button"
        disabled={pending}
        onClick={() => send({ decision: "qualified", meetingId })}
        className={cn(big, "flex-1 text-white sm:flex-none")}
        style={{ background: "var(--brand)" }}
      >
        <Check className="size-4" aria-hidden /> Qualified
      </button>
      <button
        type="button"
        disabled={pending}
        onClick={() => setMode("no")}
        className={cn(big, "bg-surface hover:bg-muted flex-1 border sm:flex-none")}
      >
        <X className="size-4" aria-hidden /> Not a fit
      </button>
      {allowDispute && (
        <button
          type="button"
          disabled={pending}
          onClick={() => setMode("dispute")}
          className={cn(big, "text-muted-foreground hover:text-foreground")}
        >
          <MessageSquareWarning className="size-4" aria-hidden /> It didn&apos;t happen
        </button>
      )}
    </div>
  );
}

export function DisputeLater({ slugs, meetingId }: { slugs: Slugs; meetingId: string }) {
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState("");
  const [pending, startTransition] = useTransition();
  if (!open)
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="text-muted-foreground hover:text-foreground text-sm underline underline-offset-2"
      >
        Something wrong? Raise a dispute
      </button>
    );
  return (
    <div className="grid gap-2">
      <textarea
        aria-label="Explain the problem"
        value={note}
        onChange={(e) => setNote(e.target.value)}
        rows={2}
        maxLength={2000}
        className="bg-surface rounded-lg border px-3 py-2 text-sm"
        placeholder="What's wrong?"
      />
      <div className="flex gap-2">
        <button
          type="button"
          disabled={pending || note.trim().length < 5}
          className={cn(big, "bg-foreground text-background")}
          onClick={() =>
            startTransition(async () => {
              const r = await reviewMeeting(slugs, { decision: "dispute", meetingId, note });
              if (r.ok) toast.success(r.message);
              else toast.error(r.error);
            })
          }
        >
          Send to agency
        </button>
        <button
          type="button"
          onClick={() => setOpen(false)}
          className={cn(big, "text-muted-foreground")}
        >
          Cancel
        </button>
      </div>
    </div>
  );
}

export function UndoButton({ slugs, meetingId }: { slugs: Slugs; meetingId: string }) {
  const [pending, startTransition] = useTransition();
  return (
    <button
      type="button"
      disabled={pending}
      className={cn(big, "bg-surface border")}
      onClick={() =>
        startTransition(async () => {
          const r = await undoReview(slugs, meetingId);
          if (r.ok) toast.success("Undone");
          else toast.error(r.error);
        })
      }
    >
      <Undo2 className="size-4" aria-hidden /> Undo my answer
    </button>
  );
}

export function ReplyForm({ slugs, disputeId }: { slugs: Slugs; disputeId: string }) {
  const [body, setBody] = useState("");
  const [pending, startTransition] = useTransition();
  return (
    <form
      className="grid gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        startTransition(async () => {
          const r = await addPortalComment(slugs, disputeId, body);
          if (r.ok) {
            toast.success(r.message);
            setBody("");
          } else toast.error(r.error);
        });
      }}
    >
      <textarea
        aria-label="Reply"
        value={body}
        onChange={(e) => setBody(e.target.value)}
        rows={2}
        maxLength={2000}
        className="bg-surface rounded-lg border px-3 py-2 text-sm"
        placeholder="Write a reply"
      />
      <button
        disabled={pending || !body.trim()}
        className={cn(big, "bg-foreground text-background justify-self-start")}
      >
        Reply
      </button>
    </form>
  );
}
