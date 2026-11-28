import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Download, FileSpreadsheet, Paperclip } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { Badge, Card, CardContent } from "@/components/ui/primitives";
import { PageHeader } from "@/components/ui/states";
import { siteUrl } from "@/lib/site";
import { createClient } from "@/lib/supabase/server";
import { cn, formatDate, formatDateTime, formatMoney } from "@/lib/utils";
import { requireAgency } from "@/server/auth";
import { getInvoiceFull } from "@/server/billing";
import { CopyLink, InvoiceStatusActions } from "./invoice-actions";

export const metadata: Metadata = { title: "Invoice" };

const TONE = { draft: "neutral", sent: "held", paid: "verified", void: "danger" } as const;

export default async function InvoicePage({
  params,
}: PageProps<"/app/billing/invoices/[invoiceId]">) {
  const { invoiceId } = await params;
  if (!/^[0-9a-f-]{36}$/.test(invoiceId)) notFound();
  const ctx = await requireAgency();
  const supabase = await createClient();
  const full = await getInvoiceFull(supabase, { id: invoiceId });
  if (!full || full.agency.id !== ctx.agency.id) notFound();
  const { invoice: inv, client, lines } = full;
  const shareUrl = `${siteUrl()}/e/${inv.share_token}`;
  const month = inv.period_start.slice(0, 7);

  return (
    <>
      <PageHeader
        title={<span className="font-mono">{inv.number}</span>}
        description={`${client.name} · ${formatDate(inv.period_start)} – ${formatDate(inv.period_end)}`}
        breadcrumbs={[
          { label: "Billing", href: `/app/billing?month=${month}` },
          { label: inv.number },
        ]}
        actions={
          <Badge tone={TONE[inv.status as keyof typeof TONE] ?? "neutral"}>
            {inv.status === "void" ? "Void" : inv.status[0]!.toUpperCase() + inv.status.slice(1)}
          </Badge>
        }
      />
      {inv.status === "void" && (
        <p
          role="alert"
          className="border-status-danger/30 bg-status-danger/5 text-status-danger mb-4 rounded-lg border px-4 py-3 text-sm"
        >
          Voided {formatDateTime(inv.voided_at)}: {inv.void_reason}. Its meetings went back to
          billable.
        </p>
      )}
      <div className="grid gap-6 lg:grid-cols-[1fr_300px]">
        <Card className="overflow-hidden">
          <ul className="divide-y">
            {lines.map((l) => (
              <li key={l.id} className="flex items-center gap-3 px-4 py-3">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm">
                    {l.meeting_id ? (
                      <Link
                        href={`/app/meetings?meeting=${l.meeting_id}`}
                        className="hover:underline"
                      >
                        {l.description}
                      </Link>
                    ) : (
                      l.description
                    )}
                  </p>
                  {l.meeting && (
                    <p className="text-muted-foreground inline-flex items-center gap-1 text-xs">
                      <Paperclip className="size-3" aria-hidden />
                      {l.meeting.evidence.length
                        ? l.meeting.evidence
                            .map((e) => e.title || e.kind.replaceAll("_", " "))
                            .join(", ")
                        : "No evidence"}
                      {l.meeting.verified_at && ` · verified ${formatDate(l.meeting.verified_at)}`}
                    </p>
                  )}
                </div>
                <span
                  className={cn(
                    "font-mono text-sm tabular-nums",
                    l.amount_cents < 0 && "text-status-verified",
                  )}
                >
                  {formatMoney(l.amount_cents, inv.currency)}
                </span>
              </li>
            ))}
          </ul>
          <div className="bg-muted/30 flex items-baseline justify-between border-t px-4 py-3">
            <span className="font-medium">Total</span>
            <span className="font-mono text-xl font-semibold">
              {formatMoney(inv.subtotal_cents, inv.currency)}
            </span>
          </div>
          {inv.notes && (
            <p className="text-muted-foreground border-t px-4 py-3 text-sm whitespace-pre-wrap">
              {inv.notes}
            </p>
          )}
        </Card>

        <div className="grid content-start gap-4">
          <Card>
            <CardContent className="grid gap-2 pt-5">
              <a
                href={`/api/invoices/${inv.id}/pdf`}
                target="_blank"
                rel="noreferrer"
                className={buttonVariants({ variant: "secondary" })}
              >
                <Download className="size-4" aria-hidden /> PDF with evidence
              </a>
              <a
                href={`/api/invoices/${inv.id}/csv`}
                className={buttonVariants({ variant: "ghost" })}
              >
                <FileSpreadsheet className="size-4" aria-hidden /> CSV for accounting
              </a>
            </CardContent>
          </Card>
          {inv.status !== "void" && (
            <Card>
              <CardContent className="grid gap-3 pt-5">
                <div>
                  <p className="text-sm font-medium">Evidence link</p>
                  <p className="text-muted-foreground text-xs">
                    {inv.status === "draft"
                      ? "Works once the invoice is marked sent."
                      : "Read-only proof for every line. Share it with your client."}
                  </p>
                </div>
                <CopyLink url={shareUrl} disabled={inv.status === "draft"} />
              </CardContent>
            </Card>
          )}
          {ctx.role !== "member" && inv.status !== "void" && (
            <Card>
              <CardContent className="grid gap-2 pt-5">
                <InvoiceStatusActions id={inv.id} status={inv.status} />
                <p className="text-muted-foreground text-xs">
                  {inv.sent_at && `Sent ${formatDate(inv.sent_at)}. `}
                  {inv.paid_at && `Paid ${formatDate(inv.paid_at)}. `}
                  Sent invoices can&apos;t be edited; void and recreate instead.
                </p>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </>
  );
}
