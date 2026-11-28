import type { Metadata } from "next";
import Link from "next/link";
import { Megaphone } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { EmptyState, PageHeader } from "@/components/ui/states";
import { createClient } from "@/lib/supabase/server";
import { requireAgency } from "@/server/auth";
import { suggestClient } from "@/server/campaigns";
import { CampaignTable, type CampaignRow } from "./campaign-table";

export const metadata: Metadata = { title: "Campaigns" };

type Stats = { sent?: number; replied?: number; positive?: number };

export default async function CampaignsPage({ searchParams }: PageProps<"/app/campaigns">) {
  const ctx = await requireAgency();
  const sp = await searchParams;
  const supabase = await createClient();
  const [campaigns, clients, meetings] = await Promise.all([
    supabase
      .from("campaigns")
      .select(
        "id, name, status, stats, client_id, external_id, integration:integrations(provider, label)",
      )
      .eq("agency_id", ctx.agency.id)
      .order("name"),
    supabase
      .from("clients")
      .select("id, name, slug")
      .eq("agency_id", ctx.agency.id)
      .neq("status", "archived")
      .order("name"),
    supabase
      .from("meetings")
      .select("campaign_id, state")
      .eq("agency_id", ctx.agency.id)
      .not("campaign_id", "is", null)
      .limit(20000),
  ]);

  const counts = new Map<string, { booked: number; held: number; verified: number }>();
  for (const m of meetings.data ?? []) {
    const c = counts.get(m.campaign_id!) ?? { booked: 0, held: 0, verified: 0 };
    c.booked++;
    if (["held", "client_verified", "not_qualified", "disputed"].includes(m.state)) c.held++;
    if (m.state === "client_verified") c.verified++;
    counts.set(m.campaign_id!, c);
  }
  const clientList = clients.data ?? [];
  const rows: CampaignRow[] = (campaigns.data ?? []).map((c) => {
    const s = (c.stats ?? {}) as Stats;
    const integ = c.integration as { provider: string; label: string | null } | null;
    return {
      id: c.id,
      name: c.name,
      status: c.status,
      provider: integ?.provider ?? "manual",
      clientId: c.client_id,
      suggestedClientId: c.client_id ? null : suggestClient(c.name, clientList),
      sent: s.sent ?? 0,
      replied: s.replied ?? 0,
      positive: s.positive ?? 0,
      ...(counts.get(c.id) ?? { booked: 0, held: 0, verified: 0 }),
    };
  });

  const view = sp.view === "unmapped" ? "unmapped" : "all";
  const q = typeof sp.q === "string" ? sp.q.trim().slice(0, 100) : "";
  const unmapped = rows.filter((r) => !r.clientId).length;

  return (
    <>
      <PageHeader
        title="Campaigns"
        description="Every campaign from your connected tools. Assign each one to a client so its meetings and replies land in the right place."
      />
      {rows.length === 0 ? (
        <EmptyState
          icon={Megaphone}
          title="No campaigns yet"
          description="Connect Smartlead, Instantly, HeyReach or EmailBison and your campaigns appear here automatically."
          action={
            <Link href="/app/integrations" className={buttonVariants()}>
              Connect a tool
            </Link>
          }
        />
      ) : (
        <CampaignTable
          q={q}
          rows={q ? rows.filter((r) => r.name.toLowerCase().includes(q.toLowerCase())) : rows}
          clients={clientList.map((c) => ({ id: c.id, name: c.name }))}
          view={view}
          unmappedCount={unmapped}
          canEdit={ctx.role !== "member"}
        />
      )}
    </>
  );
}
