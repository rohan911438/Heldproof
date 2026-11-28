import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AlertTriangle } from "lucide-react";
import { Badge, Card, CardContent, CardHeader, CardTitle } from "@/components/ui/primitives";
import { PageHeader } from "@/components/ui/states";
import { weekLabel, type ReportMetrics } from "@/lib/reports/core";
import { createClient } from "@/lib/supabase/server";
import { formatDateTime } from "@/lib/utils";
import { requireAgency } from "@/server/auth";
import { ReportEditor } from "./editor";

export const metadata: Metadata = { title: "Report" };

function Delta({ v }: { v: number | null }) {
  if (v == null || v === 0) return null;
  return (
    <span className={v > 0 ? "text-status-verified" : "text-status-danger"}>
      {v > 0 ? `+${v}%` : `${v}%`}
    </span>
  );
}

export default async function ReportPage({ params }: PageProps<"/app/reports/[reportId]">) {
  const { reportId } = await params;
  if (!/^[0-9a-f-]{36}$/.test(reportId)) notFound();
  const ctx = await requireAgency();
  const supabase = await createClient();
  const { data: r } = await supabase
    .from("reports")
    .select(
      "id, status, period_start, final_markdown, metrics, needs_review, review_reason, ai_model, sent_at, opened_at, approved_at, client:clients(id, name, slug)",
    )
    .eq("id", reportId)
    .eq("agency_id", ctx.agency.id)
    .maybeSingle();
  if (!r) notFound();
  const m = r.metrics as ReportMetrics;
  const client = r.client as { id: string; name: string; slug: string };
  const tiles = [
    { label: "Booked", value: m.booked, delta: m.change.booked },
    { label: "Held", value: m.held, delta: m.change.held },
    { label: "Qualified", value: m.verified, delta: m.change.verified },
    { label: "Show rate", value: m.showRate == null ? "–" : `${m.showRate}%` },
    { label: "Qualified rate", value: m.qualifiedRate == null ? "–" : `${m.qualifiedRate}%` },
    { label: "Booked next week", value: m.upcomingNextWeek },
  ];

  return (
    <>
      <PageHeader
        title={client.name}
        description={`Weekly report · ${weekLabel(r.period_start)}`}
        breadcrumbs={[
          { label: "Reports", href: `/app/reports?week=${r.period_start}` },
          { label: client.name },
        ]}
        actions={
          <div className="flex items-center gap-2">
            {r.ai_model ? (
              <Badge tone="neutral">Drafted by AI</Badge>
            ) : (
              <Badge tone="warning">Template</Badge>
            )}
            <Badge
              tone={r.status === "sent" ? "verified" : r.status === "approved" ? "held" : "neutral"}
            >
              {r.status === "sent" ? "Sent" : r.status === "approved" ? "Approved" : "Draft"}
            </Badge>
          </div>
        }
      />
      {r.needs_review && (
        <div
          role="alert"
          className="border-status-warning/40 bg-status-warning/5 text-status-warning mb-4 flex items-start gap-2 rounded-lg border px-4 py-3 text-sm"
        >
          <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />
          <span>
            <strong>Check before sending:</strong> {r.review_reason}. Saving your edits clears this
            flag.
          </span>
        </div>
      )}
      <div className="grid gap-6 lg:grid-cols-[1fr_300px]">
        <ReportEditor
          key={`${r.status}:${r.final_markdown}`}
          id={r.id}
          markdown={r.final_markdown ?? ""}
          status={r.status}
          canSend={ctx.role !== "member"}
        />
        <div className="grid content-start gap-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-sm">The numbers</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-muted-foreground mb-3 text-xs">
                Calculated from the ledger. The AI can only use these; it never makes up numbers.
              </p>
              <dl className="grid grid-cols-2 gap-3">
                {tiles.map((t) => (
                  <div key={t.label} className="rounded-lg border p-2.5">
                    <dt className="text-muted-foreground text-[11px]">{t.label}</dt>
                    <dd className="flex items-baseline gap-1.5 font-mono text-lg font-semibold">
                      {t.value}
                      {"delta" in t && (
                        <span className="text-xs font-normal">
                          <Delta v={t.delta ?? null} />
                        </span>
                      )}
                    </dd>
                  </div>
                ))}
              </dl>
              {m.notQualifiedReasons.length > 0 && (
                <div className="mt-4">
                  <p className="text-xs font-medium">Not-a-fit reasons</p>
                  <ul className="text-muted-foreground mt-1 text-xs">
                    {m.notQualifiedReasons.map((x) => (
                      <li key={x.reason}>
                        {x.reason}: {x.count}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              {m.topCampaigns.length > 0 && (
                <div className="mt-4">
                  <p className="text-xs font-medium">Top campaigns</p>
                  <ul className="text-muted-foreground mt-1 grid gap-1 text-xs">
                    {m.topCampaigns.map((c) => (
                      <li key={c.name} className="flex justify-between gap-2">
                        <span className="truncate">{c.name}</span>
                        <span className="font-mono">{c.meetings} mtg</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </CardContent>
          </Card>
          {r.status === "sent" && (
            <Card>
              <CardContent className="grid gap-1 pt-4 text-sm">
                <p>Sent {formatDateTime(r.sent_at)}</p>
                <p className="text-muted-foreground">
                  {r.opened_at ? `Opened ${formatDateTime(r.opened_at)}` : "Not opened yet"}
                </p>
                <Link
                  href={`/p/${ctx.agency.slug}/${client.slug}/reports`}
                  target="_blank"
                  className="text-accent hover:underline"
                >
                  View in client portal
                </Link>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </>
  );
}
