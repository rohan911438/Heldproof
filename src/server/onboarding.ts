import "server-only";
import { createClient } from "@/lib/supabase/server";

export type ChecklistStep = { id: string; label: string; minutes: number; done: boolean; href: string; optional?: boolean };

export async function getChecklist(agencyId: string) {
  const supabase = await createClient();
  const head = { count: "exact" as const, head: true };
  const [demo, sendingTools, calendars, clients, mapped, rules, invited, members, verified, agency, invoices] = await Promise.all([
    supabase.from("clients").select("id", head).eq("agency_id", agencyId).eq("is_demo", true),
    supabase.from("integrations").select("id", head).eq("agency_id", agencyId).eq("is_demo", false).in("provider", ["smartlead", "instantly", "heyreach", "emailbison"]),
    supabase.from("integrations").select("id", head).eq("agency_id", agencyId).eq("is_demo", false).in("provider", ["calcom", "calendly"]),
    supabase.from("clients").select("id").eq("agency_id", agencyId).eq("is_demo", false),
    supabase.from("campaigns").select("id", head).eq("agency_id", agencyId).eq("is_demo", false).not("client_id", "is", null),
    supabase.from("billing_rules").select("id, client:clients!inner(agency_id, is_demo)", head).eq("client.agency_id", agencyId).eq("client.is_demo", false),
    supabase.from("invites").select("id", head).eq("agency_id", agencyId).not("client_id", "is", null),
    supabase.from("client_members").select("id, client:clients!inner(agency_id, is_demo)", head).eq("client.agency_id", agencyId).eq("client.is_demo", false),
    supabase.from("meetings").select("id", head).eq("agency_id", agencyId).eq("is_demo", false).eq("state", "client_verified"),
    supabase.from("agencies").select("onboarding").eq("id", agencyId).single(),
    supabase.from("invoices").select("id, client:clients!inner(is_demo)", head).eq("agency_id", agencyId).eq("client.is_demo", false).neq("status", "void"),
  ]);
  const onboarding = (agency.data?.onboarding ?? {}) as { dismissed?: boolean; demoSeen?: boolean };
  const realClients = clients.data?.length ?? 0;

  const steps: ChecklistStep[] = [
    { id: "agency", label: "Create your workspace", minutes: 1, done: true, href: "/app/settings" },
    { id: "demo", label: "Explore with demo data", minutes: 2, done: (demo.count ?? 0) > 0 || !!onboarding.demoSeen, href: "/app?demo=1", optional: true },
    { id: "tool", label: "Connect a sending tool", minutes: 2, done: (sendingTools.count ?? 0) > 0, href: "/app/integrations" },
    { id: "calendar", label: "Connect a calendar", minutes: 3, done: (calendars.count ?? 0) > 0, href: "/app/integrations" },
    { id: "client", label: "Add a client and map campaigns", minutes: 2, done: realClients > 0 && ((mapped.count ?? 0) > 0 || (sendingTools.count ?? 0) === 0), href: "/app/clients?new=1" },
    { id: "billing", label: "Set the client's billing rule", minutes: 1, done: (rules.count ?? 0) > 0, href: "/app/clients" },
    { id: "invite", label: "Invite the client to their portal", minutes: 1, done: (invited.count ?? 0) > 0 || (members.count ?? 0) > 0, href: "/app/clients" },
    { id: "verified", label: "Get your first verified meeting", minutes: 0, done: (verified.count ?? 0) > 0, href: "/app/meetings" },
  ];
  const required = steps.filter((s) => !s.optional);
  return {
    steps,
    completed: required.filter((s) => s.done).length,
    total: required.length,
    dismissed: !!onboarding.dismissed,
    allDone: required.every((s) => s.done),
    /** Real (non-demo) firsts, celebrated once in the UI. */
    milestones: { firstVerified: (verified.count ?? 0) > 0, firstInvoice: (invoices.count ?? 0) > 0 },
  };
}
export type Checklist = Awaited<ReturnType<typeof getChecklist>>;
