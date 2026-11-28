import type { Metadata } from "next";
import Link from "next/link";
import { Building2 } from "lucide-react";
import { Badge, Card, TBody, TD, TH, THead, TR, Table } from "@/components/ui/primitives";
import { EmptyState, PageHeader } from "@/components/ui/states";
import { limit } from "@/lib/billing/plans";
import { meetingMetrics, periodBounds, type MetricMeeting } from "@/lib/metrics";
import { createClient } from "@/lib/supabase/server";
import { formatMoney, formatPercent, initials } from "@/lib/utils";
import { requireAgency } from "@/server/auth";
import { DemoDataButton } from "../demo-button";
import { NewClientButton } from "./new-client";

export const metadata: Metadata = { title: "Clients" };

const MODEL_LABEL: Record<string, string> = { per_held: "Per held", per_qualified: "Per qualified", retainer: "Retainer", hybrid: "Hybrid" };

export default async function ClientsPage({ searchParams }: PageProps<"/app/clients">) {
  const ctx = await requireAgency();
  const sp = await searchParams;
  const showArchived = sp.archived === "1";
  const supabase = await createClient();
  const since = periodBounds(30).start.toISOString();

  const [clientsRes, meetingsRes, rulesRes, membersRes] = await Promise.all([
    supabase.from("clients").select("id, name, slug, status, is_demo, website, portal_enabled").eq("agency_id", ctx.agency.id).order("name"),
    supabase.from("meetings").select("client_id, state, billing_status, scheduled_for, amount_cents").eq("agency_id", ctx.agency.id).gte("scheduled_for", since).limit(5000),
    supabase.from("billing_rules").select("client_id, model, price_per_meeting_cents, retainer_cents, currency, effective_from").order("effective_from", { ascending: false }),
    supabase.from("client_members").select("client_id"),
  ]);
  const all = clientsRes.data ?? [];
  const clients = all.filter((c) => (showArchived ? c.status === "archived" : c.status !== "archived"));
  const archivedCount = all.filter((c) => c.status === "archived").length;
  const ruleByClient = new Map<string, NonNullable<typeof rulesRes.data>[number]>();
  for (const r of rulesRes.data ?? []) if (!ruleByClient.has(r.client_id) && r.effective_from <= new Date().toISOString().slice(0, 10)) ruleByClient.set(r.client_id, r);
  const membersByClient = new Map<string, number>();
  for (const m of membersRes.data ?? []) membersByClient.set(m.client_id, (membersByClient.get(m.client_id) ?? 0) + 1);

  const activeReal = all.filter((c) => !c.is_demo && c.status !== "archived").length;
  const max = limit(ctx.agency, "clients");
  const canAdd = ctx.role !== "member";

  return (
    <>
      <PageHeader
        title="Clients"
        description={Number.isFinite(max) ? `${activeReal} of ${max} active clients on your plan.` : "Each client gets their own portal, billing rule and reports."}
        actions={canAdd && <NewClientButton defaultOpen={sp.new === "1"} />}
      />
      {all.length === 0 ? (
        <EmptyState
          icon={Building2}
          title="Add your first client"
          description="A client is a company you run outbound for. Map their campaigns, set how you bill them, and invite them to a branded portal."
          action={
            <>
              {canAdd && <NewClientButton variant="primary" />}
              <DemoDataButton variant="secondary" />
            </>
          }
        />
      ) : (
        <Card className="overflow-hidden">
          <Table>
            <THead>
              <tr>
                <TH>Client</TH>
                <TH className="hidden md:table-cell">Billing</TH>
                <TH className="text-right">Held (30d)</TH>
                <TH className="hidden text-right sm:table-cell">Qualified</TH>
                <TH className="hidden text-right lg:table-cell">Payable</TH>
                <TH className="hidden md:table-cell">Portal</TH>
              </tr>
            </THead>
            <TBody>
              {clients.map((c) => {
                const m = meetingMetrics(((meetingsRes.data ?? []) as (MetricMeeting & { client_id: string })[]).filter((x) => x.client_id === c.id));
                const rule = ruleByClient.get(c.id);
                const members = membersByClient.get(c.id) ?? 0;
                return (
                  <TR key={c.id}>
                    <TD>
                      <Link href={`/app/clients/${c.id}`} className="flex items-center gap-3">
                        <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-md border bg-muted font-mono text-[11px] font-semibold">{initials(c.name)}</span>
                        <span className="min-w-0">
                          <span className="flex items-center gap-2 font-medium hover:underline">
                            {c.name}
                            {c.is_demo && <Badge>Demo</Badge>}
                            {c.status === "paused" && <Badge tone="warning">Paused</Badge>}
                          </span>
                          {c.website && <span className="block truncate text-xs text-muted-foreground">{c.website.replace(/^https?:\/\//, "")}</span>}
                        </span>
                      </Link>
                    </TD>
                    <TD className="hidden text-muted-foreground md:table-cell">
                      {rule ? (
                        <>
                          {MODEL_LABEL[rule.model]}
                          <span className="ml-1.5 font-mono text-xs">
                            {rule.price_per_meeting_cents ? formatMoney(rule.price_per_meeting_cents, rule.currency) : formatMoney(rule.retainer_cents, rule.currency) + "/mo"}
                          </span>
                        </>
                      ) : (
                        <Link href={`/app/clients/${c.id}?tab=billing`} className="text-status-warning hover:underline">
                          Not set
                        </Link>
                      )}
                    </TD>
                    <TD className="text-right font-mono tabular-nums">{m.held}</TD>
                    <TD className="hidden text-right font-mono tabular-nums sm:table-cell">{formatPercent(m.qualifiedRate)}</TD>
                    <TD className="hidden text-right font-mono tabular-nums lg:table-cell">{m.payableCents ? formatMoney(m.payableCents, rule?.currency ?? "USD") : "—"}</TD>
                    <TD className="hidden text-xs text-muted-foreground md:table-cell">
                      {!c.portal_enabled ? "Off" : members ? `${members} user${members === 1 ? "" : "s"}` : "No users yet"}
                    </TD>
                  </TR>
                );
              })}
            </TBody>
          </Table>
          {(archivedCount > 0 || showArchived) && (
            <div className="border-t px-5 py-2.5 text-[13px]">
              <Link href={showArchived ? "/app/clients" : "/app/clients?archived=1"} className="text-muted-foreground hover:text-foreground">
                {showArchived ? "← Back to active clients" : `Show ${archivedCount} archived`}
              </Link>
            </div>
          )}
        </Card>
      )}
    </>
  );
}
