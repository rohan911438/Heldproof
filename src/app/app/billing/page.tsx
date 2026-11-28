import type { Metadata } from "next";
import Link from "next/link";
import { AlertTriangle, ChevronLeft, ChevronRight, Clock, Receipt } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { Badge, Card, TBody, TD, TH, THead, TR, Table } from "@/components/ui/primitives";
import { EmptyState, PageHeader } from "@/components/ui/states";
import { cn, formatMoney } from "@/lib/utils";
import { requireAgency } from "@/server/auth";
import { currentMonth, getBillingOverview, monthLabel, shiftMonth } from "@/server/billing";

export const metadata: Metadata = { title: "Billing" };

const STATUS = {
  draft: { label: "Draft", tone: "neutral" },
  sent: { label: "Sent", tone: "held" },
  paid: { label: "Paid", tone: "verified" },
} as const;

export default async function BillingPage({ searchParams }: PageProps<"/app/billing">) {
  const ctx = await requireAgency();
  const sp = await searchParams;
  const thisMonth = currentMonth();
  const month =
    typeof sp.month === "string" &&
    /^\d{4}-(0[1-9]|1[0-2])$/.test(sp.month) &&
    sp.month <= thisMonth
      ? sp.month
      : thisMonth;
  const rows = await getBillingOverview(ctx.agency.id, month);
  const isAdmin = ctx.role !== "member";
  const totals = new Map<string, number>();
  for (const r of rows) {
    const amount = r.invoice ? r.invoice.subtotal_cents : r.totalCents;
    const cur = r.invoice?.currency ?? r.currency;
    totals.set(cur, (totals.get(cur) ?? 0) + amount);
  }
  const awaiting = rows.reduce((s, r) => s + r.awaitingVerification, 0);
  const disputes = rows.reduce((s, r) => s + r.openDisputes, 0);

  return (
    <>
      <PageHeader
        title="Billing"
        description="What each client owes this month. Every meeting line is backed by the ledger and its evidence."
      />
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Link
            href={`/app/billing?month=${shiftMonth(month, -1)}`}
            aria-label="Previous month"
            className="bg-surface hover:bg-muted inline-flex size-8 items-center justify-center rounded-md border"
          >
            <ChevronLeft className="size-4" />
          </Link>
          <span className="min-w-36 text-center text-sm font-medium">{monthLabel(month)}</span>
          {month < thisMonth ? (
            <Link
              href={`/app/billing?month=${shiftMonth(month, 1)}`}
              aria-label="Next month"
              className="bg-surface hover:bg-muted inline-flex size-8 items-center justify-center rounded-md border"
            >
              <ChevronRight className="size-4" />
            </Link>
          ) : (
            <span
              className="text-muted-foreground/40 inline-flex size-8 items-center justify-center rounded-md border"
              aria-hidden
            >
              <ChevronRight className="size-4" />
            </span>
          )}
        </div>
        <p className="font-mono text-sm">
          {[...totals].map(([cur, cents]) => formatMoney(cents, cur)).join(" + ") ||
            formatMoney(0, "USD")}
          <span className="text-muted-foreground ml-1.5 font-sans text-xs">total</span>
        </p>
      </div>

      {(awaiting > 0 || disputes > 0) && (
        <div className="mb-4 grid gap-2 sm:grid-cols-2">
          {awaiting > 0 && (
            <Link
              href="/app/meetings?view=awaiting_client"
              className="bg-surface hover:bg-muted flex items-center gap-2 rounded-lg border px-3 py-2 text-sm"
            >
              <Clock className="text-status-held size-4" aria-hidden />
              <span>
                <strong>{awaiting}</strong> meeting{awaiting === 1 ? "" : "s"} still waiting for
                client review could become billable.
              </span>
            </Link>
          )}
          {disputes > 0 && (
            <Link
              href="/app/meetings?view=disputed"
              className="border-status-danger/30 bg-surface hover:bg-muted flex items-center gap-2 rounded-lg border px-3 py-2 text-sm"
            >
              <AlertTriangle className="text-status-danger size-4" aria-hidden />
              <span>
                <strong>{disputes}</strong> disputed meeting{disputes === 1 ? " is" : "s are"} left
                off invoices until resolved.
              </span>
            </Link>
          )}
        </div>
      )}

      {rows.length === 0 ? (
        <EmptyState
          icon={Receipt}
          title="No clients yet"
          description="Add a client and set a billing rule to start invoicing."
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <Table>
              <THead>
                <tr>
                  <TH>Client</TH>
                  <TH className="text-right">Billable meetings</TH>
                  <TH className="text-right">Meetings</TH>
                  <TH className="text-right">Retainer</TH>
                  <TH className="text-right">Total</TH>
                  <TH className="text-right">Invoice</TH>
                </tr>
              </THead>
              <TBody>
                {rows.map((r) => (
                  <TR key={r.clientId}>
                    <TD>
                      <Link
                        href={`/app/clients/${r.clientId}?tab=billing`}
                        className="font-medium hover:underline"
                      >
                        {r.clientName}
                      </Link>
                      {(r.awaitingVerification > 0 || r.openDisputes > 0) && (
                        <p className="text-muted-foreground text-xs">
                          {[
                            r.awaitingVerification && `${r.awaitingVerification} awaiting review`,
                            r.openDisputes && `${r.openDisputes} disputed`,
                          ]
                            .filter(Boolean)
                            .join(" · ")}
                        </p>
                      )}
                    </TD>
                    <TD className="text-right font-mono tabular-nums">{r.payableCount}</TD>
                    <TD className="text-right font-mono tabular-nums">
                      {formatMoney(r.meetingsCents, r.currency)}
                    </TD>
                    <TD className="text-right font-mono tabular-nums">
                      {r.retainerCents ? formatMoney(r.retainerCents, r.currency) : "–"}
                    </TD>
                    <TD className="text-right font-mono font-medium tabular-nums">
                      {formatMoney(
                        r.invoice ? r.invoice.subtotal_cents : r.totalCents,
                        r.invoice?.currency ?? r.currency,
                      )}
                    </TD>
                    <TD className="text-right">
                      {r.invoice ? (
                        <Link
                          href={`/app/billing/invoices/${r.invoice.id}`}
                          className="inline-flex items-center gap-2 hover:underline"
                        >
                          <span className="font-mono text-xs">{r.invoice.number}</span>
                          <Badge
                            tone={
                              STATUS[r.invoice.status as keyof typeof STATUS]?.tone ?? "neutral"
                            }
                          >
                            {STATUS[r.invoice.status as keyof typeof STATUS]?.label ??
                              r.invoice.status}
                          </Badge>
                        </Link>
                      ) : !r.hasRule ? (
                        <Link
                          href={`/app/clients/${r.clientId}?tab=billing`}
                          className="text-status-warning text-xs hover:underline"
                        >
                          Set a billing rule
                        </Link>
                      ) : isAdmin && r.totalCents > 0 ? (
                        <Link
                          href={`/app/billing/new?client=${r.clientId}&month=${month}`}
                          className={cn(buttonVariants({ size: "sm", variant: "secondary" }))}
                        >
                          Create invoice
                        </Link>
                      ) : (
                        <span className="text-muted-foreground text-xs">Nothing to bill</span>
                      )}
                    </TD>
                  </TR>
                ))}
              </TBody>
            </Table>
          </div>
        </Card>
      )}
    </>
  );
}
