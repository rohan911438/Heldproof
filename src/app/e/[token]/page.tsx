import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CheckCircle2, Download, Paperclip } from "lucide-react";
import { createAdminClient } from "@/lib/supabase/admin";
import { formatDate, formatMoney } from "@/lib/utils";
import { getInvoiceFull } from "@/server/billing";

export const metadata: Metadata = {
  title: "Invoice evidence",
  robots: { index: false, follow: false },
};
export const dynamic = "force-dynamic";

const VIA: Record<string, string> = {
  email_link: "email link",
  portal: "client portal",
  auto_confirm: "auto-confirmed",
  dispute_resolution: "dispute resolution",
};

export default async function EvidencePage({ params }: PageProps<"/e/[token]">) {
  const { token } = await params;
  if (!/^[0-9a-f]{36}$/.test(token)) notFound();
  const full = await getInvoiceFull(createAdminClient(), { shareToken: token });
  if (!full || !["sent", "paid"].includes(full.invoice.status)) notFound();
  const { invoice: inv, client, agency, lines } = full;

  return (
    <main
      className="bg-background min-h-dvh px-4 py-8"
      style={{ ["--brand" as string]: agency.brand_color } as React.CSSProperties}
    >
      <div className="mx-auto max-w-2xl">
        <header className="mb-6 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            {agency.logo_url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={agency.logo_url} alt="" className="size-8 rounded-md object-contain" />
            ) : (
              <span
                className="inline-flex size-8 items-center justify-center rounded-md text-sm font-semibold text-white"
                style={{ background: agency.brand_color }}
              >
                {agency.name.slice(0, 1)}
              </span>
            )}
            <span className="font-medium">{agency.name}</span>
          </div>
          <a
            href={`/api/invoices/${token}/pdf?share=1`}
            className="bg-surface hover:bg-muted inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-sm"
          >
            <Download className="size-4" aria-hidden /> PDF
          </a>
        </header>
        <h1 className="text-xl font-semibold">
          Invoice <span className="font-mono">{inv.number}</span> for {client.name}
        </h1>
        <p className="text-muted-foreground mt-1 text-sm">
          {formatDate(inv.period_start)} – {formatDate(inv.period_end)} ·{" "}
          {formatMoney(inv.subtotal_cents, inv.currency)} · {inv.status === "paid" ? "Paid" : "Due"}
        </p>

        <ul className="mt-6 grid gap-3">
          {lines.map((l) => {
            const m = l.meeting;
            const ev = m?.evidence.filter((e) => e.visible_to_client) ?? [];
            return (
              <li key={l.id} className="bg-surface rounded-xl border p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-medium">
                      {m ? m.lead?.full_name || m.lead?.email : l.description}
                    </p>
                    {m && (
                      <p className="text-muted-foreground text-sm">
                        {[m.lead?.title, m.lead?.company].filter(Boolean).join(" · ")}
                      </p>
                    )}
                  </div>
                  <span className="font-mono text-sm">
                    {formatMoney(l.amount_cents, inv.currency)}
                  </span>
                </div>
                {m && (
                  <div className="mt-3 grid gap-1.5 text-sm">
                    <p className="text-muted-foreground">
                      Held {formatDate(m.held_at ?? m.scheduled_for)}
                    </p>
                    {m.verified_at && (
                      <p className="text-status-verified inline-flex items-center gap-1.5">
                        <CheckCircle2 className="size-4" aria-hidden /> Confirmed{" "}
                        {formatDate(m.verified_at)}
                        {m.verifierName && ` by ${m.verifierName}`}
                        {m.verified_via && VIA[m.verified_via] && ` (${VIA[m.verified_via]})`}
                      </p>
                    )}
                    {ev.length > 0 && (
                      <ul className="flex flex-wrap gap-1.5">
                        {ev.map((e, i) => (
                          <li key={i}>
                            {e.url ? (
                              <a
                                href={e.url}
                                target="_blank"
                                rel="noreferrer"
                                className="hover:bg-muted inline-flex items-center gap-1 rounded-md border px-2 py-1 text-xs"
                              >
                                <Paperclip className="size-3" aria-hidden />{" "}
                                {e.title || e.kind.replaceAll("_", " ")}
                              </a>
                            ) : (
                              <span className="inline-flex items-center gap-1 rounded-md border px-2 py-1 text-xs">
                                <Paperclip className="size-3" aria-hidden />{" "}
                                {e.title || e.kind.replaceAll("_", " ")}
                              </span>
                            )}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
        <p className="text-muted-foreground mt-10 text-center text-xs">Verified with Heldproof</p>
      </div>
    </main>
  );
}
