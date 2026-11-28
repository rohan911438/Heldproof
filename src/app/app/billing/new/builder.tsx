"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertTriangle, Paperclip, Plus, Trash2, Undo2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/primitives";
import {
  calculateInvoice,
  monthPeriod,
  type BillableMeeting,
  type BillingRule,
  type InvoiceLine,
} from "@/lib/billing/calculate";
import { cn, formatMoney } from "@/lib/utils";
import { createInvoiceAction } from "../actions";

type Line = InvoiceLine & { evidence: number | null };

export function InvoiceBuilder({
  clientId,
  month,
  currency,
  warnings,
  existing,
  lines,
  rules,
  meetings,
}: {
  clientId: string;
  month: string;
  currency: string;
  warnings: string[];
  existing: { id: string; number: string } | null;
  lines: Line[];
  rules: BillingRule[];
  meetings: BillableMeeting[];
}) {
  const [excluded, setExcluded] = useState<Record<string, string>>({});
  const [custom, setCustom] = useState<{ description: string; amount: string }[]>([]);
  const [notes, setNotes] = useState("");
  const [pending, startTransition] = useTransition();
  const router = useRouter();

  // Same pure function as the server, so the preview total always matches what gets saved.
  const preview = useMemo(
    () =>
      calculateInvoice(meetings, rules, monthPeriod(month), {
        excludeIds: Object.keys(excluded),
        customLines: custom.map((c) => ({
          description: c.description,
          amount_cents: Math.round(Number(c.amount || 0) * 100),
        })),
      }),
    [meetings, rules, month, excluded, custom],
  );
  const missingReason = Object.values(excluded).some((r) => r.trim().length < 3);

  function submit() {
    startTransition(async () => {
      const r = await createInvoiceAction({
        clientId,
        month,
        excluded: Object.entries(excluded).map(([meetingId, reason]) => ({ meetingId, reason })),
        custom: custom
          .filter((c) => c.description.trim() && Number(c.amount))
          .map((c) => ({
            description: c.description,
            amountCents: Math.round(Number(c.amount) * 100),
          })),
        notes,
      });
      if (r.ok) {
        toast.success(r.message);
        router.push(`/app/billing/invoices/${r.data.id}`);
      } else toast.error(r.error);
    });
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_300px]">
      <div className="grid content-start gap-4">
        {existing && (
          <div
            role="alert"
            className="border-status-warning/40 bg-status-warning/5 text-status-warning flex items-start gap-2 rounded-lg border px-4 py-3 text-sm"
          >
            <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />
            <span>
              This client already has invoice{" "}
              <Link href={`/app/billing/invoices/${existing.id}`} className="font-mono underline">
                {existing.number}
              </Link>{" "}
              for this month. Only meetings not on it are listed here.
            </span>
          </div>
        )}
        {warnings.map((w) => (
          <p
            key={w}
            className="border-status-warning/40 bg-status-warning/5 text-status-warning rounded-lg border px-4 py-2 text-sm"
          >
            {w}
          </p>
        ))}
        <Card className="overflow-hidden">
          <ul className="divide-y">
            {lines.map((l, i) => {
              const id = l.meeting_id;
              const isOut = id != null && id in excluded;
              return (
                <li
                  key={id ?? `${l.kind}-${i}`}
                  className={cn("grid gap-2 px-4 py-3", isOut && "bg-muted/40")}
                >
                  <div className="flex items-center gap-3">
                    <div className="min-w-0 flex-1">
                      <p
                        className={cn(
                          "truncate text-sm",
                          isOut && "text-muted-foreground line-through",
                        )}
                      >
                        {l.description}
                      </p>
                      <p className="text-muted-foreground text-xs">
                        {l.kind === "meeting" ? (
                          <span className="inline-flex items-center gap-1">
                            <Paperclip className="size-3" aria-hidden />{" "}
                            {l.evidence
                              ? `${l.evidence} evidence item${l.evidence === 1 ? "" : "s"}`
                              : "No evidence attached"}
                          </span>
                        ) : l.kind === "retainer" ? (
                          "Retainer"
                        ) : (
                          "Adjustment"
                        )}
                      </p>
                    </div>
                    <span
                      className={cn(
                        "font-mono text-sm tabular-nums",
                        isOut && "text-muted-foreground line-through",
                      )}
                    >
                      {formatMoney(l.amount_cents, currency)}
                    </span>
                    {id &&
                      (isOut ? (
                        <Button
                          size="sm"
                          variant="ghost"
                          aria-label="Put back"
                          onClick={() =>
                            setExcluded((e) => {
                              const next = { ...e };
                              delete next[id];
                              return next;
                            })
                          }
                        >
                          <Undo2 className="size-4" />
                        </Button>
                      ) : (
                        <Button
                          size="sm"
                          variant="ghost"
                          aria-label="Remove line"
                          onClick={() => setExcluded((e) => ({ ...e, [id]: "" }))}
                        >
                          <Trash2 className="size-4" />
                        </Button>
                      ))}
                  </div>
                  {isOut && (
                    <Input
                      autoFocus
                      aria-label="Reason for removing"
                      placeholder="Why is this meeting not billed? (logged)"
                      value={excluded[id]}
                      onChange={(e) => setExcluded((x) => ({ ...x, [id]: e.target.value }))}
                      className="h-8 text-sm"
                    />
                  )}
                </li>
              );
            })}
            {custom.map((c, i) => (
              <li key={`c${i}`} className="flex items-center gap-2 px-4 py-3">
                <Input
                  aria-label="Custom line description"
                  placeholder="Description"
                  value={c.description}
                  onChange={(e) =>
                    setCustom((x) =>
                      x.map((y, j) => (j === i ? { ...y, description: e.target.value } : y)),
                    )
                  }
                  className="h-8 flex-1 text-sm"
                />
                <Input
                  aria-label="Amount"
                  inputMode="decimal"
                  placeholder="0.00"
                  value={c.amount}
                  onChange={(e) =>
                    setCustom((x) =>
                      x.map((y, j) =>
                        j === i ? { ...y, amount: e.target.value.replace(/[^0-9.-]/g, "") } : y,
                      ),
                    )
                  }
                  className="h-8 w-28 text-right font-mono text-sm"
                />
                <Button
                  size="sm"
                  variant="ghost"
                  aria-label="Delete custom line"
                  onClick={() => setCustom((x) => x.filter((_, j) => j !== i))}
                >
                  <Trash2 className="size-4" />
                </Button>
              </li>
            ))}
          </ul>
          <div className="border-t px-4 py-2">
            <Button
              size="sm"
              variant="ghost"
              onClick={() => setCustom((x) => [...x, { description: "", amount: "" }])}
              disabled={custom.length >= 20}
            >
              <Plus className="size-4" aria-hidden /> Add custom line
            </Button>
          </div>
        </Card>
        <label className="grid gap-1.5 text-sm">
          <span className="font-medium">Notes on the invoice (optional)</span>
          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            rows={2}
            maxLength={1000}
            className="bg-surface rounded-md border px-3 py-2 text-sm"
            placeholder="Payment terms, PO number…"
          />
        </label>
      </div>

      <Card className="h-fit lg:sticky lg:top-20">
        <CardContent className="grid gap-3 pt-5">
          <div className="flex justify-between text-sm">
            <span className="text-muted-foreground">Meetings billed</span>
            <span className="font-mono">{preview.meetingCount}</span>
          </div>
          <div className="flex items-baseline justify-between border-t pt-3">
            <span className="font-medium">Total</span>
            <span className="font-mono text-2xl font-semibold">
              {formatMoney(preview.subtotal_cents, preview.currency)}
            </span>
          </div>
          <p className="text-muted-foreground text-xs">
            Creating the invoice marks these meetings as invoiced. You can void it later; voiding
            makes them billable again.
          </p>
          <Button
            onClick={submit}
            loading={pending}
            disabled={missingReason || preview.lines.length === 0 || preview.subtotal_cents < 0}
          >
            Create invoice
          </Button>
          {missingReason && (
            <p className="text-status-warning text-xs">Add a reason for each removed meeting.</p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
