"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { ChevronLeft, ChevronRight, SearchX } from "lucide-react";
import { EvidenceStrength, StageBadge } from "@/components/ledger";
import { Button } from "@/components/ui/button";
import { Card, TBody, TD, TH, THead, TR, Table } from "@/components/ui/primitives";
import { EmptyState } from "@/components/ui/states";
import { cn, formatDateTime, formatMoney } from "@/lib/utils";
import type { MeetingFilters, MeetingRow } from "@/server/queries/meetings";
import { bulkTransition } from "./actions";
import { useUpdateParams } from "./filters";

export function MeetingsTable({
  result,
  filters,
  timeZone,
}: {
  result: { rows: MeetingRow[]; total: number; page: number; pages: number; truncated: boolean };
  filters: MeetingFilters;
  timeZone: string;
}) {
  const { update, pending: navPending } = useUpdateParams();
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [pending, startTransition] = useTransition();
  const { rows } = result;
  const allSelected = rows.length > 0 && rows.every((r) => selected.has(r.id));

  const toggle = (id: string) =>
    setSelected((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });

  const runBulk = (to: "held" | "no_show") =>
    startTransition(async () => {
      const res = await bulkTransition([...selected], to);
      if (res.ok) {
        toast.success(res.message ?? "Updated");
        setSelected(new Set());
      } else toast.error(res.error);
    });

  if (rows.length === 0) {
    return (
      <EmptyState
        icon={SearchX}
        title={filters.view === "all" && !filters.q && !filters.client ? "No meetings in this period" : "Nothing matches these filters"}
        description={filters.view === "awaiting_client" ? "Every held meeting has been reviewed by its client. Nice." : "Try a wider date range or clear the filters."}
        action={
          <Button variant="secondary" onClick={() => update({ view: null, q: null, client: null, range: null })}>
            Clear filters
          </Button>
        }
      />
    );
  }

  return (
    <Card className={cn("overflow-hidden transition-opacity", navPending && "opacity-70")}>
      {selected.size > 0 && (
        <div className="flex flex-wrap items-center gap-2 border-b bg-accent-soft px-5 py-2 text-sm">
          <span className="font-medium">{selected.size} selected</span>
          <Button size="sm" variant="secondary" loading={pending} onClick={() => runBulk("held")}>
            Mark held
          </Button>
          <Button size="sm" variant="secondary" loading={pending} onClick={() => runBulk("no_show")}>
            Mark no-show
          </Button>
          <button className="ml-auto text-[13px] text-muted-foreground hover:text-foreground" onClick={() => setSelected(new Set())}>
            Clear
          </button>
        </div>
      )}
      <Table>
        <THead>
          <tr>
            <TH className="w-10">
              <input
                type="checkbox"
                aria-label="Select all"
                checked={allSelected}
                onChange={() => setSelected(allSelected ? new Set() : new Set(rows.map((r) => r.id)))}
                className="accent-[var(--accent)]"
              />
            </TH>
            <TH>Attendee</TH>
            <TH className="hidden md:table-cell">Client</TH>
            <TH>When</TH>
            <TH>Stage</TH>
            <TH className="hidden lg:table-cell">Proof</TH>
            <TH className="hidden text-right sm:table-cell">Amount</TH>
          </tr>
        </THead>
        <TBody>
          {rows.map((r) => (
            <TR key={r.id} className={cn("cursor-pointer", selected.has(r.id) && "bg-accent-soft/50")} onClick={() => update({ meeting: r.id }, { resetPage: false })}>
              <TD onClick={(e) => e.stopPropagation()}>
                <input type="checkbox" aria-label="Select meeting" checked={selected.has(r.id)} onChange={() => toggle(r.id)} className="accent-[var(--accent)]" />
              </TD>
              <TD>
                <div className="max-w-56 truncate font-medium">{r.lead?.full_name || r.lead?.email || "Unknown attendee"}</div>
                <div className="max-w-56 truncate text-xs text-muted-foreground">{[r.lead?.title, r.lead?.company].filter(Boolean).join(" · ") || r.lead?.email}</div>
              </TD>
              <TD className="hidden text-muted-foreground md:table-cell">{r.client?.name}</TD>
              <TD className="font-mono text-xs whitespace-nowrap text-muted-foreground tabular-nums">{formatDateTime(r.scheduled_for, timeZone)}</TD>
              <TD>
                <StageBadge state={r.state} billing={r.billing_status} />
              </TD>
              <TD className="hidden lg:table-cell">
                {r.state === "booked" || r.state === "cancelled" || r.state === "rescheduled" ? (
                  <span className="text-xs text-muted-foreground">—</span>
                ) : (
                  <EvidenceStrength kinds={r.evidenceKinds} />
                )}
              </TD>
              <TD className="hidden text-right font-mono text-xs tabular-nums sm:table-cell">
                {r.amount_cents ? formatMoney(r.amount_cents, r.currency ?? "USD") : <span className="text-muted-foreground">—</span>}
              </TD>
            </TR>
          ))}
        </TBody>
      </Table>
      <div className="flex items-center justify-between border-t px-5 py-2.5 text-[13px] text-muted-foreground">
        <span>
          {result.total} meeting{result.total === 1 ? "" : "s"}
          {result.truncated && " (showing the most recent 1,000; narrow the date range to see more)"}
        </span>
        {result.pages > 1 && (
          <div className="flex items-center gap-1">
            <Button size="icon-sm" variant="ghost" aria-label="Previous page" disabled={result.page <= 1} onClick={() => update({ page: String(result.page - 1) }, { resetPage: false })}>
              <ChevronLeft />
            </Button>
            <span className="font-mono tabular-nums">
              {result.page} / {result.pages}
            </span>
            <Button size="icon-sm" variant="ghost" aria-label="Next page" disabled={result.page >= result.pages} onClick={() => update({ page: String(result.page + 1) }, { resetPage: false })}>
              <ChevronRight />
            </Button>
          </div>
        )}
      </div>
    </Card>
  );
}
