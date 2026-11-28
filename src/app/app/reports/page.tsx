import type { Metadata } from "next";
import Link from "next/link";
import { AlertTriangle, ChevronLeft, ChevronRight, FileText } from "lucide-react";
import { Badge, Card, TBody, TD, TH, THead, TR, Table } from "@/components/ui/primitives";
import { EmptyState, PageHeader } from "@/components/ui/states";
import { addDays, weekLabel, weekStart, type ReportMetrics } from "@/lib/reports/core";
import { createClient } from "@/lib/supabase/server";
import { requireAgency } from "@/server/auth";
import { headlineOf } from "@/server/reports";
import { GenerateWeekButton, SendAllButton } from "./report-buttons";

export const metadata: Metadata = { title: "Reports" };

function currentWeek() {
  return weekStart(new Date());
}

const STATUS = {
  draft: { label: "Draft", tone: "neutral" },
  approved: { label: "Approved", tone: "held" },
  sent: { label: "Sent", tone: "verified" },
} as const;

export default async function ReportsPage({ searchParams }: PageProps<"/app/reports">) {
  const ctx = await requireAgency();
  const sp = await searchParams;
  const thisWeek = currentWeek();
  const wk =
    typeof sp.week === "string" && /^\d{4}-\d{2}-\d{2}$/.test(sp.week)
      ? weekStart(new Date(`${sp.week}T00:00:00Z`))
      : thisWeek;
  const supabase = await createClient();
  const [{ data: clients }, { data: reports }] = await Promise.all([
    supabase
      .from("clients")
      .select("id, name")
      .eq("agency_id", ctx.agency.id)
      .eq("status", "active")
      .order("name"),
    supabase
      .from("reports")
      .select(
        "id, client_id, status, needs_review, review_reason, final_markdown, metrics, sent_at, opened_at, ai_model",
      )
      .eq("agency_id", ctx.agency.id)
      .eq("period_start", wk),
  ]);
  const byClient = new Map((reports ?? []).map((r) => [r.client_id, r]));
  const unsent = (reports ?? []).filter((r) => r.status !== "sent");
  const isAdmin = ctx.role !== "member";

  return (
    <>
      <PageHeader
        title="Reports"
        description="Weekly updates for each client. Drafts are written from your real numbers; you review, edit and send."
        actions={
          <div className="flex flex-wrap gap-2">
            <GenerateWeekButton
              week={wk}
              hasMissing={(clients ?? []).some((c) => !byClient.has(c.id))}
            />
            {isAdmin && unsent.length > 0 && (
              <SendAllButton
                week={wk}
                ids={unsent.map((r) => r.id)}
                needsReview={unsent.filter((r) => r.needs_review).length}
              />
            )}
          </div>
        }
      />
      <div className="mb-4 flex items-center gap-2">
        <Link
          href={`/app/reports?week=${addDays(wk, -7)}`}
          aria-label="Previous week"
          className="bg-surface hover:bg-muted inline-flex size-8 items-center justify-center rounded-md border"
        >
          <ChevronLeft className="size-4" />
        </Link>
        <span className="min-w-40 text-center font-mono text-sm">
          {weekLabel(wk)}
          {wk === thisWeek && (
            <span className="text-muted-foreground ml-2 font-sans text-xs">this week</span>
          )}
        </span>
        {wk < thisWeek ? (
          <Link
            href={`/app/reports?week=${addDays(wk, 7)}`}
            aria-label="Next week"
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

      {!clients?.length ? (
        <EmptyState
          icon={FileText}
          title="No active clients"
          description="Add a client first. Reports are drafted for every active client each Friday."
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <Table>
              <THead>
                <tr>
                  <TH>Client</TH>
                  <TH>Headline</TH>
                  <TH className="text-right">Held</TH>
                  <TH className="text-right">Qualified</TH>
                  <TH className="text-right">Status</TH>
                </tr>
              </THead>
              <TBody>
                {clients.map((c) => {
                  const r = byClient.get(c.id);
                  const m = r?.metrics as ReportMetrics | undefined;
                  return (
                    <TR key={c.id}>
                      <TD className="font-medium">
                        {r ? (
                          <Link href={`/app/reports/${r.id}`} className="hover:underline">
                            {c.name}
                          </Link>
                        ) : (
                          c.name
                        )}
                      </TD>
                      <TD className="max-w-md">
                        {r ? (
                          <Link
                            href={`/app/reports/${r.id}`}
                            className="line-clamp-1 hover:underline"
                          >
                            {headlineOf(r.final_markdown)}
                          </Link>
                        ) : (
                          <span className="text-muted-foreground">No draft yet</span>
                        )}
                        {r?.needs_review && (
                          <p className="text-status-warning mt-0.5 flex items-center gap-1 text-xs">
                            <AlertTriangle className="size-3" aria-hidden /> {r.review_reason}
                          </p>
                        )}
                      </TD>
                      <TD className="text-right font-mono tabular-nums">{m?.held ?? "–"}</TD>
                      <TD className="text-right font-mono tabular-nums">{m?.verified ?? "–"}</TD>
                      <TD className="text-right">
                        {r ? (
                          <span className="inline-flex flex-col items-end gap-0.5">
                            <Badge tone={STATUS[r.status].tone}>{STATUS[r.status].label}</Badge>
                            {r.opened_at && (
                              <span className="text-muted-foreground text-[11px]">Opened</span>
                            )}
                          </span>
                        ) : (
                          "–"
                        )}
                      </TD>
                    </TR>
                  );
                })}
              </TBody>
            </Table>
          </div>
        </Card>
      )}
    </>
  );
}
