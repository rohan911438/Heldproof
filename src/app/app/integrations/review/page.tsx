import type { Metadata } from "next";
import { CheckCircle2 } from "lucide-react";
import { Badge, Card } from "@/components/ui/primitives";
import { EmptyState, PageHeader } from "@/components/ui/states";
import type { NormalizedEventInput } from "@/lib/integrations";
import { createClient } from "@/lib/supabase/server";
import { formatDateTime } from "@/lib/utils";
import { requireAgency } from "@/server/auth";
import { ReviewActions } from "./review-actions";

export const metadata: Metadata = { title: "Needs review" };

const KIND = {
  ambiguous_held: {
    label: "Several matches",
    hint: "This recorded call fits more than one meeting. Pick the right one.",
  },
  unmatched_held: {
    label: "No match",
    hint: "We couldn't find a booked meeting for this recorded call. Pick one, or dismiss it.",
  },
  no_client: {
    label: "No client",
    hint: "This booking's lead isn't linked to a client. Choose who it's for.",
  },
} as const;

export default async function ReviewPage() {
  const ctx = await requireAgency();
  const supabase = await createClient();
  const { data: items } = await supabase
    .from("integration_review_items")
    .select("id, kind, title, details, created_at, integration:integrations(label)")
    .eq("agency_id", ctx.agency.id)
    .eq("status", "open")
    .order("created_at", { ascending: false })
    .limit(100);
  const { data: clients } = await supabase
    .from("clients")
    .select("id, name")
    .eq("agency_id", ctx.agency.id)
    .neq("status", "archived")
    .order("name");

  // Candidate meetings: explicit candidates, or anything within ±1 day of the call.
  const withCandidates = await Promise.all(
    (items ?? []).map(async (it) => {
      const d = it.details as { event?: NormalizedEventInput; candidateIds?: string[] };
      const ev = d.event;
      if (it.kind === "no_client" || !ev?.held) return { it, ev, candidates: [] };
      const t = Date.parse(ev.held.started_at);
      let q = supabase
        .from("meetings")
        .select(
          "id, scheduled_for, state, title, client:clients(name), lead:leads(full_name, email)",
        )
        .eq("agency_id", ctx.agency.id);
      q = d.candidateIds?.length
        ? q.in("id", d.candidateIds)
        : q
            .gte("scheduled_for", new Date(t - 86_400_000).toISOString())
            .lte("scheduled_for", new Date(t + 86_400_000).toISOString())
            .in("state", ["booked", "no_show", "held"]);
      const { data } = await q.order("scheduled_for").limit(20);
      return {
        it,
        ev,
        candidates: (data ?? []).map((m) => {
          const lead = m.lead as { full_name: string | null; email: string } | null;
          return {
            id: m.id,
            label: `${lead?.full_name || lead?.email || m.title || "Meeting"} · ${(m.client as { name: string } | null)?.name ?? ""} · ${formatDateTime(m.scheduled_for)}`,
          };
        }),
      };
    }),
  );

  return (
    <>
      <PageHeader
        title="Needs review"
        description="Incoming data Heldproof wouldn't guess about. Each decision is logged on the meeting."
        breadcrumbs={[
          { label: "Integrations", href: "/app/integrations" },
          { label: "Needs review" },
        ]}
      />
      {!withCandidates.length ? (
        <EmptyState
          icon={CheckCircle2}
          title="All clear"
          description="Everything coming in from your tools was matched automatically."
        />
      ) : (
        <div className="grid gap-3">
          {withCandidates.map(({ it, ev, candidates }) => {
            const k = KIND[it.kind as keyof typeof KIND];
            return (
              <Card key={it.id} className="grid gap-3 p-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="font-medium">{it.title}</p>
                    <p className="text-muted-foreground text-xs">
                      {(it.integration as { label: string } | null)?.label} ·{" "}
                      {formatDateTime(it.created_at)}
                      {ev?.held && ` · call at ${formatDateTime(ev.held.started_at)}`}
                      {ev?.booking && ` · booked for ${formatDateTime(ev.booking.start)}`}
                    </p>
                  </div>
                  <Badge tone="warning">{k?.label ?? it.kind}</Badge>
                </div>
                <p className="text-muted-foreground text-sm">{k?.hint}</p>
                {ctx.role !== "member" && (
                  <ReviewActions
                    id={it.id}
                    kind={it.kind}
                    candidates={candidates}
                    clients={clients ?? []}
                  />
                )}
              </Card>
            );
          })}
        </div>
      )}
    </>
  );
}
