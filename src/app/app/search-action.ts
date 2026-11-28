"use server";

import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { formatDate } from "@/lib/utils";
import { requireAgency } from "@/server/auth";

export type SearchResult = {
  type: "client" | "meeting" | "campaign";
  id: string;
  title: string;
  subtitle?: string;
  href: string;
};

/** Escapes characters that have meaning in PostgREST filter strings / LIKE patterns. */
function likeTerm(q: string) {
  return `%${q.replace(/[%_\\]/g, (c) => `\\${c}`).replace(/[,()]/g, " ")}%`;
}

export async function searchEverything(raw: string): Promise<SearchResult[]> {
  const parsed = z.string().trim().min(2).max(80).safeParse(raw);
  if (!parsed.success) return [];
  const { agency } = await requireAgency();
  const supabase = await createClient();
  const term = likeTerm(parsed.data);

  const [clients, leads, campaigns] = await Promise.all([
    supabase.from("clients").select("id, name, slug").eq("agency_id", agency.id).ilike("name", term).limit(5),
    supabase
      .from("leads")
      .select("id, full_name, company, email")
      .eq("agency_id", agency.id)
      .or(`full_name.ilike.${term},company.ilike.${term},email.ilike.${term}`)
      .limit(8),
    supabase.from("campaigns").select("id, name").eq("agency_id", agency.id).ilike("name", term).limit(5),
  ]);

  const leadIds = (leads.data ?? []).map((l) => l.id);
  const meetings = leadIds.length
    ? await supabase
        .from("meetings")
        .select("id, scheduled_for, lead_id, client:clients(name)")
        .eq("agency_id", agency.id)
        .in("lead_id", leadIds)
        .order("scheduled_for", { ascending: false })
        .limit(8)
    : { data: [] as never[] };
  const leadById = new Map((leads.data ?? []).map((l) => [l.id, l]));

  return [
    ...(clients.data ?? []).map((c) => ({ type: "client" as const, id: c.id, title: c.name, href: `/app/clients/${c.id}` })),
    ...(meetings.data ?? []).map((m) => {
      const lead = m.lead_id ? leadById.get(m.lead_id) : undefined;
      return {
        type: "meeting" as const,
        id: m.id,
        title: `${lead?.full_name ?? lead?.email ?? "Meeting"}${lead?.company ? ` · ${lead.company}` : ""}`,
        subtitle: `${m.client?.name ?? ""} · ${formatDate(m.scheduled_for)}`,
        href: `/app/meetings?meeting=${m.id}`,
      };
    }),
    ...(campaigns.data ?? []).map((c) => ({ type: "campaign" as const, id: c.id, title: c.name, href: `/app/campaigns?q=${encodeURIComponent(c.name)}` })),
  ];
}
