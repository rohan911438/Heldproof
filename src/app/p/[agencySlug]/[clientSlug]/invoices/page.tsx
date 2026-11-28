import Link from "next/link";
import { Receipt } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { formatDate, formatMoney } from "@/lib/utils";
import { requirePortal } from "@/server/auth";

export default async function PortalInvoices({
  params,
}: PageProps<"/p/[agencySlug]/[clientSlug]/invoices">) {
  const { agencySlug, clientSlug } = await params;
  const ctx = await requirePortal(agencySlug, clientSlug);
  const supabase = await createClient();
  const { data: invoices } = await supabase
    .from("invoices")
    .select(
      "id, number, period_start, period_end, status, currency, subtotal_cents, sent_at, share_token, invoice_lines(id, meeting_id, description, quantity, amount_cents, position)",
    )
    .eq("client_id", ctx.client.id)
    .in("status", ["sent", "paid"])
    .order("period_start", { ascending: false });
  const base = `/p/${agencySlug}/${clientSlug}`;

  return (
    <div className="mx-auto grid max-w-2xl gap-4">
      <h1 className="text-xl font-semibold">Invoices</h1>
      {!invoices?.length ? (
        <div className="text-muted-foreground flex items-center gap-3 rounded-xl border border-dashed p-6 text-sm">
          <Receipt className="size-5" aria-hidden /> No invoices yet.
        </div>
      ) : (
        invoices.map((inv) => (
          <details key={inv.id} className="bg-surface rounded-xl border">
            <summary className="flex min-h-12 cursor-pointer list-none flex-wrap items-center justify-between gap-2 px-4 py-3">
              <span>
                <span className="font-mono font-medium">{inv.number}</span>
                <span className="text-muted-foreground ml-2 text-sm">
                  {formatDate(inv.period_start)} – {formatDate(inv.period_end)}
                </span>
              </span>
              <span className="flex items-center gap-3">
                <span className="font-mono">{formatMoney(inv.subtotal_cents, inv.currency)}</span>
                <span
                  className={
                    inv.status === "paid"
                      ? "text-status-verified text-xs"
                      : "text-muted-foreground text-xs"
                  }
                >
                  {inv.status === "paid" ? "Paid" : "Due"}
                </span>
              </span>
            </summary>
            <ul className="divide-y border-t text-sm">
              {[...inv.invoice_lines]
                .sort((a, b) => a.position - b.position)
                .map((l) => (
                  <li key={l.id} className="flex items-center justify-between gap-3 px-4 py-2.5">
                    {l.meeting_id ? (
                      <Link href={`${base}/meetings/${l.meeting_id}`} className="hover:underline">
                        {l.description}
                      </Link>
                    ) : (
                      <span>{l.description}</span>
                    )}
                    <span className="font-mono">{formatMoney(l.amount_cents, inv.currency)}</span>
                  </li>
                ))}
            </ul>
            <div className="flex flex-wrap gap-4 border-t px-4 py-2.5 text-sm">
              <a
                href={`/e/${inv.share_token}`}
                className="font-medium hover:underline"
                style={{ color: "var(--brand)" }}
              >
                Proof for every line
              </a>
              <a
                href={`/api/invoices/${inv.share_token}/pdf?share=1`}
                className="font-medium hover:underline"
                style={{ color: "var(--brand)" }}
              >
                Download PDF
              </a>
            </div>
          </details>
        ))
      )}
    </div>
  );
}
