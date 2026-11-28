import { FileText } from "lucide-react";
import { ReportMarkdown } from "@/components/report-markdown";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { formatDate } from "@/lib/utils";
import { requirePortal } from "@/server/auth";

export default async function PortalReports({
  params,
}: PageProps<"/p/[agencySlug]/[clientSlug]/reports">) {
  const { agencySlug, clientSlug } = await params;
  const ctx = await requirePortal(agencySlug, clientSlug);
  const supabase = await createClient();
  const { data: reports } = await supabase
    .from("reports")
    .select("id, period_start, period_end, final_markdown, sent_at, opened_at")
    .eq("client_id", ctx.client.id)
    .eq("status", "sent")
    .order("period_start", { ascending: false })
    .limit(52);
  // Client views count as "opened" (agency previews do not).
  const unopened = (reports ?? []).filter((r) => !r.opened_at).map((r) => r.id);
  if (ctx.role !== "agency" && unopened.length) {
    await createAdminClient()
      .from("reports")
      .update({ opened_at: new Date().toISOString() })
      .in("id", unopened)
      .is("opened_at", null);
  }

  return (
    <div className="mx-auto grid max-w-2xl gap-4">
      <h1 className="text-xl font-semibold">Weekly reports</h1>
      {!reports?.length ? (
        <div className="text-muted-foreground flex items-center gap-3 rounded-xl border border-dashed p-6 text-sm">
          <FileText className="size-5" aria-hidden /> Your first weekly report will show up here.
        </div>
      ) : (
        reports.map((r, i) => (
          <details key={r.id} open={i === 0} className="group bg-surface rounded-xl border">
            <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-2 px-4 py-3">
              <span className="font-medium">
                Week of {formatDate(r.period_start)} – {formatDate(r.period_end)}
              </span>
              <span className="text-muted-foreground text-xs group-open:hidden">Read</span>
            </summary>
            <div className="border-t px-4 py-4">
              <ReportMarkdown md={r.final_markdown ?? ""} />
            </div>
          </details>
        ))
      )}
    </div>
  );
}
