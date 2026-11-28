import { invoiceCsv } from "@/lib/billing/calculate";
import { siteUrl } from "@/lib/site";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { getInvoiceFull } from "@/server/billing";
import { renderInvoicePdf } from "@/server/invoice-pdf";

export const dynamic = "force-dynamic";

/**
 * GET /api/invoices/:id/pdf | csv            (signed-in agency members, via RLS)
 * GET /api/invoices/:shareToken/pdf?share=1  (anyone with the evidence link; sent/paid only)
 */
export async function GET(req: Request, ctx: RouteContext<"/api/invoices/[id]/[format]">) {
  const { id, format } = await ctx.params;
  if (format !== "pdf" && format !== "csv") return new Response("Not found", { status: 404 });
  const shared = new URL(req.url).searchParams.get("share") === "1";

  let full;
  if (shared) {
    if (!/^[0-9a-f]{36}$/.test(id)) return new Response("Not found", { status: 404 });
    full = await getInvoiceFull(createAdminClient(), { shareToken: id });
    if (full && !["sent", "paid"].includes(full.invoice.status)) full = null;
    // The public evidence page only shows client-visible evidence.
    if (full)
      full.lines.forEach(
        (l) =>
          l.meeting && (l.meeting.evidence = l.meeting.evidence.filter((e) => e.visible_to_client)),
      );
  } else {
    if (!/^[0-9a-f-]{36}$/.test(id)) return new Response("Not found", { status: 404 });
    const supabase = await createClient();
    const { data: auth } = await supabase.auth.getUser();
    if (!auth.user) return new Response("Sign in required", { status: 401 });
    full = await getInvoiceFull(supabase, { id });
  }
  if (!full) return new Response("Not found", { status: 404 });

  const name = `${full.invoice.number}-${full.client.slug}`.replace(/[^A-Za-z0-9_-]/g, "");
  const headers = { "cache-control": "private, no-store", "x-content-type-options": "nosniff" };

  if (format === "csv") {
    const csv = invoiceCsv({
      number: full.invoice.number,
      currency: full.invoice.currency,
      lines: full.lines.map((l) => ({
        kind: l.kind as "meeting",
        description: l.description,
        quantity: l.quantity,
        unit_cents: l.unit_cents,
        amount_cents: l.amount_cents,
        date: l.meeting?.scheduled_for.slice(0, 10) ?? null,
      })),
    });
    return new Response(csv, {
      headers: {
        ...headers,
        "content-type": "text/csv; charset=utf-8",
        "content-disposition": `attachment; filename="${name}.csv"`,
      },
    });
  }
  const pdf = await renderInvoicePdf(full, `${siteUrl()}/e/${full.invoice.share_token}`);
  return new Response(pdf as BodyInit, {
    headers: {
      ...headers,
      "content-type": "application/pdf",
      "content-disposition": `inline; filename="${name}.pdf"`,
    },
  });
}
