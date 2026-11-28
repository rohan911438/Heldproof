"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { Sparkles } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { NativeSelect } from "@/components/ui/input";
import { Badge, Card, TBody, TD, TH, THead, TR, Table } from "@/components/ui/primitives";
import { cn, formatNumber, formatPercent, safeRatio } from "@/lib/utils";
import { applySuggestionsAction, assignCampaignsAction } from "./actions";

export type CampaignRow = {
  id: string;
  name: string;
  status: string | null;
  provider: string;
  clientId: string | null;
  suggestedClientId: string | null;
  sent: number;
  replied: number;
  positive: number;
  booked: number;
  held: number;
  verified: number;
};

const PROVIDER: Record<string, string> = {
  smartlead: "Smartlead",
  instantly: "Instantly",
  heyreach: "HeyReach",
  emailbison: "EmailBison",
  manual: "Manual",
  demo: "Demo",
};

export function CampaignTable({
  rows,
  clients,
  view,
  unmappedCount,
  canEdit,
  q,
}: {
  q?: string;
  rows: CampaignRow[];
  clients: { id: string; name: string }[];
  view: "all" | "unmapped";
  unmappedCount: number;
  canEdit: boolean;
}) {
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [bulkClient, setBulkClient] = useState("");
  const [pending, startTransition] = useTransition();
  const clientName = useMemo(() => new Map(clients.map((c) => [c.id, c.name])), [clients]);
  const visible = view === "unmapped" ? rows.filter((r) => !r.clientId) : rows;
  const suggestions = rows.filter((r) => !r.clientId && r.suggestedClientId);
  const allChecked = visible.length > 0 && visible.every((r) => selected.has(r.id));

  function run(
    fn: () => Promise<{ ok: boolean; message?: string; error?: string }>,
    after?: () => void,
  ) {
    startTransition(async () => {
      const r = await fn();
      if (r.ok) {
        toast.success(r.message);
        after?.();
      } else toast.error(r.error);
    });
  }

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-1.5" role="tablist" aria-label="Filter campaigns">
          {(["all", "unmapped"] as const).map((v) => (
            <Link
              key={v}
              role="tab"
              aria-selected={view === v}
              href={v === "all" ? "/app/campaigns" : "/app/campaigns?view=unmapped"}
              className={cn(
                "inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-sm",
                view === v
                  ? "border-foreground bg-foreground text-background"
                  : "bg-surface hover:bg-muted",
              )}
            >
              {v === "all" ? `All ${rows.length}` : "Unassigned"}
              {v === "unmapped" && unmappedCount > 0 && (
                <span className="bg-status-warning rounded-full px-1.5 text-[11px] font-medium text-white">
                  {unmappedCount}
                </span>
              )}
            </Link>
          ))}
        </div>
        {q && (
          <Link
            href="/app/campaigns"
            className="bg-muted inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-sm"
          >
            Matching &ldquo;{q}&rdquo; <span aria-hidden>×</span>
            <span className="sr-only">Clear search</span>
          </Link>
        )}
        {canEdit && suggestions.length > 0 && (
          <Button
            variant="secondary"
            size="sm"
            loading={pending}
            onClick={() =>
              run(() =>
                applySuggestionsAction(
                  suggestions.map((s) => ({ campaignId: s.id, clientId: s.suggestedClientId! })),
                ),
              )
            }
          >
            <Sparkles className="size-4" aria-hidden /> Apply {suggestions.length} suggestion
            {suggestions.length === 1 ? "" : "s"}
          </Button>
        )}
      </div>

      {canEdit && selected.size > 0 && (
        <div className="bg-surface sticky top-16 z-10 flex flex-wrap items-center gap-2 rounded-lg border p-2 pl-3 shadow-sm">
          <span className="text-sm font-medium">{selected.size} selected</span>
          <NativeSelect
            aria-label="Assign to client"
            value={bulkClient}
            onChange={(e) => setBulkClient(e.target.value)}
            className="h-8 w-56 text-sm"
          >
            <option value="">Choose a client…</option>
            <option value="__none">Unassign</option>
            {clients.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </NativeSelect>
          <Button
            size="sm"
            disabled={!bulkClient}
            loading={pending}
            onClick={() =>
              run(
                () =>
                  assignCampaignsAction([...selected], bulkClient === "__none" ? null : bulkClient),
                () => setSelected(new Set()),
              )
            }
          >
            Assign
          </Button>
          <Button size="sm" variant="ghost" onClick={() => setSelected(new Set())}>
            Clear
          </Button>
        </div>
      )}

      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <Table>
            <THead>
              <tr>
                {canEdit && (
                  <TH className="w-10">
                    <input
                      type="checkbox"
                      aria-label="Select all"
                      checked={allChecked}
                      onChange={(e) =>
                        setSelected(
                          e.target.checked ? new Set(visible.map((r) => r.id)) : new Set(),
                        )
                      }
                      className="accent-[var(--accent)]"
                    />
                  </TH>
                )}
                <TH>Campaign</TH>
                <TH className="min-w-52">Client</TH>
                <TH className="text-right">Sent</TH>
                <TH className="text-right">Positive replies</TH>
                <TH className="text-right">Booked</TH>
                <TH className="text-right">Held</TH>
                <TH className="text-right">Verified</TH>
              </tr>
            </THead>
            <TBody>
              {visible.map((r) => (
                <TR key={r.id} className={cn(!r.clientId && "bg-status-warning/[0.04]")}>
                  {canEdit && (
                    <TD>
                      <input
                        type="checkbox"
                        aria-label={`Select ${r.name}`}
                        checked={selected.has(r.id)}
                        onChange={(e) => {
                          const next = new Set(selected);
                          if (e.target.checked) next.add(r.id);
                          else next.delete(r.id);
                          setSelected(next);
                        }}
                        className="accent-[var(--accent)]"
                      />
                    </TD>
                  )}
                  <TD>
                    <p className="font-medium">{r.name}</p>
                    <p className="text-muted-foreground text-xs">
                      {PROVIDER[r.provider] ?? r.provider}
                      {r.status && ` · ${r.status}`}
                    </p>
                  </TD>
                  <TD>
                    {canEdit ? (
                      <div className="grid gap-1">
                        <NativeSelect
                          aria-label={`Client for ${r.name}`}
                          defaultValue={r.clientId ?? ""}
                          key={r.clientId ?? "none"}
                          disabled={pending}
                          className={cn("h-8 text-sm", !r.clientId && "border-status-warning/50")}
                          onChange={(e) =>
                            run(() => assignCampaignsAction([r.id], e.target.value || null))
                          }
                        >
                          <option value="">Unassigned</option>
                          {clients.map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.name}
                            </option>
                          ))}
                        </NativeSelect>
                        {r.suggestedClientId && (
                          <button
                            type="button"
                            className="text-accent inline-flex items-center gap-1 justify-self-start text-xs hover:underline"
                            onClick={() =>
                              run(() => assignCampaignsAction([r.id], r.suggestedClientId))
                            }
                          >
                            <Sparkles className="size-3" aria-hidden /> Looks like{" "}
                            {clientName.get(r.suggestedClientId)}
                          </button>
                        )}
                      </div>
                    ) : r.clientId ? (
                      clientName.get(r.clientId)
                    ) : (
                      <Badge tone="warning">Unassigned</Badge>
                    )}
                  </TD>
                  <TD className="text-right font-mono tabular-nums">{formatNumber(r.sent)}</TD>
                  <TD className="text-right font-mono tabular-nums">
                    {formatNumber(r.positive)}
                    <span className="text-muted-foreground ml-1 text-xs">
                      {formatPercent(safeRatio(r.positive, r.sent), 1)}
                    </span>
                  </TD>
                  <TD className="text-right font-mono tabular-nums">{r.booked}</TD>
                  <TD className="text-right font-mono tabular-nums">{r.held}</TD>
                  <TD className="text-right font-mono font-medium tabular-nums">{r.verified}</TD>
                </TR>
              ))}
              {visible.length === 0 && (
                <TR>
                  <TD colSpan={8} className="text-muted-foreground py-10 text-center text-sm">
                    Every campaign is assigned to a client.
                  </TD>
                </TR>
              )}
            </TBody>
          </Table>
        </div>
      </Card>
    </div>
  );
}
