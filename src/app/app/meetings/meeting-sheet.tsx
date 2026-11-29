"use client";

import Link from "next/link";
import { useRouter, useSearchParams, usePathname } from "next/navigation";
import { useActionState, useRef, useState, useTransition } from "react";
import { Dialog as D } from "radix-ui";
import { toast } from "sonner";
import { ExternalLink, Link2, Mail, Paperclip, Send, ShieldAlert } from "lucide-react";
import { EVIDENCE_ICONS, EvidenceStrength, StageBadge, Timeline, type TimelineEntry } from "@/components/ledger";
import { Button } from "@/components/ui/button";
import { Field, Input, NativeSelect, Textarea } from "@/components/ui/input";
import { Badge } from "@/components/ui/primitives";
import { Dialog, DialogContent, SheetContent, Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/overlays";
import {
  ACTION_LABELS,
  NOT_QUALIFIED_REASON_LABELS,
  STAGE_LABELS,
  nextStates,
  type MeetingState,
  type NotQualifiedReason,
} from "@/lib/ledger/transitions";
import { formatDateTime, formatMoney } from "@/lib/utils";
import type { MeetingDetail } from "@/server/queries/meetings";
import { addDisputeComment, addEvidence, getEvidenceUrl, requestVerification, transitionMeeting, uploadEvidence } from "./actions";

const ACTOR_LABEL: Record<string, string> = { agency_user: "Agency", client_user: "Client", system: "Heldproof", integration: "Integration" };

function timelineFrom(detail: MeetingDetail): TimelineEntry[] {
  return detail.events.map((e) => {
    const name = e.actor_id ? detail.names[e.actor_id] : undefined;
    const actor = name ? `${name} (${ACTOR_LABEL[e.actor_type]?.toLowerCase()})` : ACTOR_LABEL[e.actor_type] ?? e.actor_type;
    const meta = (e.metadata ?? {}) as Record<string, unknown>;
    let title = "Updated";
    if (e.action === "created") title = "Meeting booked";
    else if (e.action === "transition" && e.to_state) title = `${e.from_state ? STAGE_LABELS[e.from_state as MeetingState] + " → " : ""}${STAGE_LABELS[e.to_state as MeetingState]}`;
    else if (e.action === "invoiced") title = "Added to invoice";
    else if (e.action === "invoice_voided") title = "Invoice voided";
    else if (e.action === "excluded_from_invoice") title = "Excluded from invoice";
    const via = meta.verified_via === "email_link" ? " via email" : meta.verified_via === "auto_confirm" ? " automatically" : "";
    const reason = typeof meta.reason === "string" ? NOT_QUALIFIED_REASON_LABELS[meta.reason as NotQualifiedReason] : undefined;
    return {
      id: e.id,
      at: e.created_at,
      title: title + via,
      actor,
      note: [reason, e.note].filter(Boolean).join(": ") || null,
      tone: e.to_state === "client_verified" ? "verified" : e.to_state === "disputed" ? "danger" : e.to_state === "not_qualified" || e.to_state === "no_show" ? "warning" : "default",
    };
  });
}

/* ── Transition with optional input dialog ─────────────────────────────────── */
function TransitionAction({ meetingId, from, to, primary }: { meetingId: string; from: MeetingState; to: MeetingState; primary?: boolean }) {
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const [note, setNote] = useState("");
  const [when, setWhen] = useState("");
  const needsDialog = to === "cancelled" || to === "rescheduled" || to === "disputed" || from === "disputed";
  const label = from === "disputed" ? `Resolve as ${STAGE_LABELS[to].toLowerCase()}` : (ACTION_LABELS[to] ?? STAGE_LABELS[to]);

  const run = () =>
    startTransition(async () => {
      const res = await transitionMeeting({
        meetingId,
        to,
        note: note || null,
        newScheduledFor: when ? new Date(when).toISOString() : null,
        reason: from === "disputed" && to === "not_qualified" ? "other" : null,
      });
      if (res.ok) {
        toast.success(to === "held" ? "Marked held. The client has been asked to verify." : (res.message ?? "Updated"));
        setOpen(false);
        setNote("");
      } else toast.error(res.error);
    });

  if (!needsDialog) {
    return (
      <Button size="sm" variant={primary ? "primary" : "secondary"} loading={pending} onClick={run}>
        {label}
      </Button>
    );
  }
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <D.Trigger asChild>
        <Button size="sm" variant={to === "disputed" || to === "cancelled" ? "ghost" : primary ? "primary" : "secondary"}>
          {label}
        </Button>
      </D.Trigger>
      <DialogContent
        title={label}
        description={
          to === "rescheduled"
            ? "We'll keep this meeting in the history and create a new linked booking."
            : to === "disputed"
              ? "Disputed meetings are held back from invoices until resolved."
              : from === "disputed"
                ? "Write down what you agreed with the client. Both sides can see this."
                : undefined
        }
      >
        <div className="grid gap-4">
          {to === "rescheduled" && (
            <Field label="New date and time" htmlFor="when">
              <Input id="when" type="datetime-local" value={when} onChange={(e) => setWhen(e.target.value)} required />
            </Field>
          )}
          <Field label={to === "cancelled" ? "Reason" : to === "rescheduled" ? "Note (optional)" : "Note"} htmlFor="note">
            <Textarea id="note" value={note} onChange={(e) => setNote(e.target.value)} maxLength={2000} />
          </Field>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button
              variant={to === "cancelled" ? "danger" : "primary"}
              loading={pending}
              disabled={(to !== "rescheduled" && !note.trim()) || (to === "rescheduled" && !when)}
              onClick={run}
            >
              {label}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

/* ── Evidence ──────────────────────────────────────────────────────────────── */
function EvidencePanel({ detail }: { detail: MeetingDetail }) {
  const [mode, setMode] = useState<"none" | "link" | "file">("none");
  const withToast =
    (fn: typeof addEvidence) =>
    async (prev: unknown, form: FormData) => {
      const s = await fn(prev, form);
      if (s.ok) {
        toast.success(s.message ?? "Saved");
        setMode("none");
      } else toast.error(s.error);
      return s;
    };
  const [linkState, linkAction, linkPending] = useActionState(withToast(addEvidence), null);
  const [, fileAction, filePending] = useActionState(withToast(uploadEvidence), null);
  const formRef = useRef<HTMLFormElement>(null);

  const open = async (id: string) => {
    const res = await getEvidenceUrl(id);
    if (res.ok) window.open(res.data.url, "_blank", "noopener,noreferrer");
    else toast.error(res.error);
  };

  return (
    <div className="grid gap-3">
      <div className="flex items-center justify-between">
        <EvidenceStrength kinds={detail.evidence.map((e) => e.kind)} />
        <div className="flex gap-1">
          <Button size="sm" variant="ghost" onClick={() => setMode(mode === "link" ? "none" : "link")}>
            Add link or note
          </Button>
          <Button size="sm" variant="ghost" onClick={() => setMode(mode === "file" ? "none" : "file")}>
            <Paperclip /> Upload
          </Button>
        </div>
      </div>

      {mode === "link" && (
        <form ref={formRef} action={linkAction} className="grid gap-3 rounded-lg border bg-muted/30 p-3">
          <input type="hidden" name="meetingId" value={detail.meeting.id} />
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Type" htmlFor="kind">
              <NativeSelect id="kind" name="kind" defaultValue="recording">
                <option value="recording">Recording</option>
                <option value="transcript">Transcript or summary</option>
                <option value="calendar_event">Calendar event</option>
                <option value="attendance">Attendance report</option>
                <option value="email">Email thread</option>
                <option value="note">Note</option>
                <option value="link">Other link</option>
              </NativeSelect>
            </Field>
            <Field label="Title (optional)" htmlFor="title">
              <Input id="title" name="title" placeholder="Fathom recording" />
            </Field>
          </div>
          <Field label="Link" htmlFor="url" error={linkState && !linkState.ok ? linkState.fieldErrors?.url : undefined}>
            <Input id="url" name="url" type="url" placeholder="https://" />
          </Field>
          <Field label="Note (optional)" htmlFor="summary">
            <Textarea id="summary" name="summary" className="min-h-16" />
          </Field>
          <label className="flex items-center gap-2 text-[13px]">
            <input type="checkbox" name="visibleToClient" defaultChecked value="on" className="accent-[var(--accent)]" onChange={(e) => (e.target.value = e.target.checked ? "on" : "off")} />
            Visible to the client
          </label>
          <div className="flex justify-end">
            <Button type="submit" size="sm" loading={linkPending}>
              Save evidence
            </Button>
          </div>
        </form>
      )}
      {mode === "file" && (
        <form action={fileAction} className="grid gap-3 rounded-lg border bg-muted/30 p-3">
          <input type="hidden" name="meetingId" value={detail.meeting.id} />
          <Input type="file" name="file" required accept=".pdf,.png,.jpg,.jpeg,.webp,.gif,.mp3,.m4a,.wav,.mp4,.webm,.mov,.txt,.csv,.eml,.docx,.xlsx,.pptx" className="h-auto py-1.5" aria-label="File" />
          <p className="text-xs text-muted-foreground">PDF, image, audio or document. Up to 10 MB.</p>
          <div className="flex justify-end">
            <Button type="submit" size="sm" loading={filePending}>
              Upload
            </Button>
          </div>
        </form>
      )}

      {detail.evidence.length === 0 ? (
        <p className="rounded-lg border border-dashed px-4 py-6 text-center text-sm text-muted-foreground">
          No proof attached yet. Recordings and attendance reports make verification and invoicing dispute-free.
        </p>
      ) : (
        <ul className="grid gap-2">
          {detail.evidence.map((e) => {
            const Icon = EVIDENCE_ICONS[e.kind] ?? Paperclip;
            return (
              <li key={e.id} className="flex items-start gap-3 rounded-lg border bg-surface p-3">
                <Icon className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="truncate text-sm font-medium">{e.title || e.kind.replace("_", " ")}</span>
                    {!e.visible_to_client && <Badge>Internal</Badge>}
                  </div>
                  {e.summary && <p className="mt-0.5 text-[13px] text-pretty text-muted-foreground">{e.summary}</p>}
                  <p className="mt-1 font-mono text-[11px] text-muted-foreground">
                    {e.source} · {formatDateTime(e.captured_at)}
                  </p>
                </div>
                {(e.url || e.storage_path) && (
                  <Button size="icon-sm" variant="ghost" aria-label="Open evidence" onClick={() => open(e.id)}>
                    <ExternalLink />
                  </Button>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

/* ── Dispute thread ────────────────────────────────────────────────────────── */
function DisputeThread({ detail }: { detail: MeetingDetail }) {
  const open = detail.disputes.find((d) => d.status === "open");
  const [body, setBody] = useState("");
  const [pending, startTransition] = useTransition();
  if (detail.disputes.length === 0) return null;
  const openingNote = detail.events.filter((e) => e.to_state === "disputed").at(-1)?.note;

  return (
    <section className={open ? "rounded-lg border border-status-danger/30 bg-status-danger/5 p-4" : "rounded-lg border bg-muted/40 p-4"}>
      <h3 className={open ? "flex items-center gap-2 text-sm font-semibold text-status-danger" : "flex items-center gap-2 text-sm font-semibold text-muted-foreground"}>
        <ShieldAlert className="size-4" aria-hidden /> {open ? "Open dispute" : "Dispute resolved"}
      </h3>
      {openingNote && <p className="mt-2 text-sm">&ldquo;{openingNote}&rdquo;</p>}
      <ul className="mt-3 grid gap-2">
        {detail.disputes.flatMap((d) =>
          (d.comments ?? [])
            .slice()
            .sort((a, b) => a.created_at.localeCompare(b.created_at))
            .map((c) => (
              <li key={c.id} className="rounded-md bg-surface px-3 py-2 text-sm">
                <p className="text-xs text-muted-foreground">
                  {detail.names[c.author_id] ?? "Someone"} · {c.author_type === "client_user" ? "client" : "agency"} · {formatDateTime(c.created_at)}
                </p>
                <p className="mt-0.5 whitespace-pre-wrap">{c.body}</p>
              </li>
            )),
        )}
      </ul>
      {open && (
        <div className="mt-3 grid gap-2">
          <Textarea value={body} onChange={(e) => setBody(e.target.value)} placeholder="Reply to the client…" className="min-h-16 bg-surface" aria-label="Reply" />
          <div className="flex justify-end">
            <Button
              size="sm"
              variant="secondary"
              loading={pending}
              disabled={!body.trim()}
              onClick={() =>
                startTransition(async () => {
                  const res = await addDisputeComment(open.id, body);
                  if (res.ok) {
                    setBody("");
                    toast.success("Reply posted");
                  } else toast.error(res.error);
                })
              }
            >
              <Send /> Reply
            </Button>
          </div>
        </div>
      )}
      {detail.disputes
        .filter((d) => d.status === "resolved" && d.resolution)
        .map((d) => (
          <p key={d.id} className="mt-3 text-[13px] text-muted-foreground">
            Resolution: {d.resolution}
          </p>
        ))}
    </section>
  );
}

/* ── Sheet ─────────────────────────────────────────────────────────────────── */
export function MeetingSheet({ detail, timeZone }: { detail: MeetingDetail; timeZone: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [pending, startTransition] = useTransition();
  const m = detail.meeting;
  const close = () => {
    const next = new URLSearchParams(params.toString());
    next.delete("meeting");
    router.push(`${pathname}${next.size ? `?${next}` : ""}`, { scroll: false });
  };
  const actions = nextStates(m.state, "agency");
  const primaryAction: MeetingState | undefined = m.state === "booked" ? "held" : undefined;

  return (
    <D.Root open onOpenChange={(o) => !o && close()}>
      <SheetContent title={`Meeting with ${m.lead?.full_name ?? "attendee"}`}>
        <div className="border-b px-5 pt-4 pb-4">
          <div className="flex items-center gap-2 pr-8">
            <StageBadge state={m.state} billing={m.billing_status} />
            <span className="font-mono text-xs text-muted-foreground">{m.source}</span>
          </div>
          <h2 className="mt-2 text-lg font-semibold tracking-tight">{m.lead?.full_name || m.lead?.email || "Unknown attendee"}</h2>
          <p className="text-sm text-muted-foreground">{[m.lead?.title, m.lead?.company].filter(Boolean).join(" · ")}</p>
          <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] text-muted-foreground">
            <Link href={`/app/clients/${m.client?.id}`} className="hover:text-foreground">
              {m.client?.name}
            </Link>
            <span className="font-mono">{formatDateTime(m.scheduled_for, timeZone)}</span>
            {m.lead?.email && (
              <a href={`mailto:${m.lead.email}`} className="inline-flex items-center gap-1 hover:text-foreground">
                <Mail className="size-3.5" aria-hidden /> {m.lead.email}
              </a>
            )}
            {m.lead?.linkedin_url && (
              <a href={m.lead.linkedin_url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 hover:text-foreground">
                <Link2 className="size-3.5" aria-hidden /> LinkedIn
              </a>
            )}
          </div>
          {(actions.length > 0 || m.state === "held") && (
            <div className="mt-4 flex flex-wrap gap-2">
              {actions.map((to) => (
                <TransitionAction key={to} meetingId={m.id} from={m.state} to={to} primary={to === primaryAction} />
              ))}
              {m.state === "held" && (
                <Button
                  size="sm"
                  variant="secondary"
                  loading={pending}
                  onClick={() =>
                    startTransition(async () => {
                      const res = await requestVerification(m.id);
                      if (res.ok) toast.success(res.message ?? "Sent");
                      else toast.error(res.error);
                    })
                  }
                >
                  <Send /> {m.verification_requested_at ? "Resend verification" : "Ask client to verify"}
                </Button>
              )}
            </div>
          )}
          {m.state === "held" && (
            <p className="mt-2 text-xs text-muted-foreground">
              Waiting for the client. Auto-confirms {m.client?.auto_confirm_days ?? 3} days after the meeting if they don&apos;t respond.
            </p>
          )}
          {m.state === "not_qualified" && m.not_qualified_reason && (
            <p className="mt-3 rounded-md bg-status-warning/10 px-3 py-2 text-sm text-status-warning">
              Client marked not qualified: {NOT_QUALIFIED_REASON_LABELS[m.not_qualified_reason as NotQualifiedReason]}
              {m.not_qualified_note ? ` — "${m.not_qualified_note}"` : ""}
            </p>
          )}
          {detail.rescheduledTo && (
            <button onClick={() => router.push(`${pathname}?meeting=${detail.rescheduledTo!.id}`)} className="mt-3 text-[13px] text-accent hover:underline">
              Rescheduled to {formatDateTime(detail.rescheduledTo.scheduled_for, timeZone)} →
            </button>
          )}
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4">
          <div className="grid gap-5">
            <DisputeThread detail={detail} />
            <Tabs defaultValue="evidence">
              <TabsList>
                <TabsTrigger value="evidence">Proof ({detail.evidence.length})</TabsTrigger>
                <TabsTrigger value="history">History</TabsTrigger>
                <TabsTrigger value="billing">Billing</TabsTrigger>
              </TabsList>
              <TabsContent value="evidence" className="pt-4">
                <EvidencePanel detail={detail} />
              </TabsContent>
              <TabsContent value="history" className="pt-4">
                <Timeline entries={timelineFrom(detail)} timeZone={timeZone} />
              </TabsContent>
              <TabsContent value="billing" className="pt-4">
                <dl className="grid grid-cols-2 gap-3 text-sm">
                  <div>
                    <dt className="text-xs text-muted-foreground">Billing rule</dt>
                    <dd className="mt-0.5">
                      {detail.rule
                        ? `${detail.rule.model.replace("_", " ")}${detail.rule.price_per_meeting_cents ? ` · ${formatMoney(detail.rule.price_per_meeting_cents, detail.rule.currency)}` : ""}`
                        : "No billing rule yet"}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-muted-foreground">Status</dt>
                    <dd className="mt-0.5 capitalize">{m.billing_status.replace("_", " ")}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-muted-foreground">Amount</dt>
                    <dd className="mt-0.5 font-mono">{m.amount_cents ? formatMoney(m.amount_cents, m.currency ?? "USD") : "—"}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-muted-foreground">Invoice</dt>
                    <dd className="mt-0.5">
                      {m.invoice ? (
                        <Link href={`/app/billing/invoices/${m.invoice.id}`} className="text-accent hover:underline">
                          {m.invoice.number}
                        </Link>
                      ) : (
                        "—"
                      )}
                    </dd>
                  </div>
                </dl>
                {!detail.rule && (
                  <Link href={`/app/clients/${m.client?.id}?tab=billing`} className="mt-4 inline-block text-[13px] text-accent hover:underline">
                    Set a billing rule for {m.client?.name} →
                  </Link>
                )}
              </TabsContent>
            </Tabs>
          </div>
        </div>
      </SheetContent>
    </D.Root>
  );
}
