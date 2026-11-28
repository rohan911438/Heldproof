import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { Database } from "@/lib/supabase/types";

export type AgencyRole = Database["public"]["Enums"]["agency_role"];
export type ClientRole = Database["public"]["Enums"]["client_role"];
export type Agency = Database["public"]["Tables"]["agencies"]["Row"];

export const ACTIVE_AGENCY_COOKIE = "hp_agency";

const ROLE_RANK: Record<AgencyRole, number> = { member: 1, admin: 2, owner: 3 };
export function roleAtLeast(role: AgencyRole, min: AgencyRole) {
  return ROLE_RANK[role] >= ROLE_RANK[min];
}

export type SessionUser = { id: string; email: string };

/** The signed-in user (verified JWT), or null. Cached per request. */
export const getUser = cache(async (): Promise<SessionUser | null> => {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();
  if (error || !data?.claims?.sub) return null;
  return { id: data.claims.sub, email: (data.claims.email as string | undefined) ?? "" };
});

export async function requireUser(next?: string): Promise<SessionUser> {
  const user = await getUser();
  if (!user) redirect(next ? `/login?next=${encodeURIComponent(next)}` : "/login");
  return user;
}

export type AgencyMembership = { role: AgencyRole; agency: Agency };
export type ClientMembership = {
  role: ClientRole;
  client: { id: string; name: string; slug: string; logo_url: string | null };
  agency: { id: string; name: string; slug: string; logo_url: string | null; brand_color: string };
};

/** All agency and client memberships for the current user. Cached per request. */
export const getMemberships = cache(async () => {
  const user = await getUser();
  if (!user) return { agencies: [] as AgencyMembership[], clients: [] as ClientMembership[] };
  const supabase = await createClient();
  const [agencyRes, clientRes] = await Promise.all([
    supabase.from("agency_members").select("role, agency:agencies(*)").eq("user_id", user.id),
    supabase
      .from("client_members")
      .select(
        "role, client:clients(id, name, slug, logo_url, agency:agencies(id, name, slug, logo_url, brand_color))",
      )
      .eq("user_id", user.id),
  ]);
  const agencies: AgencyMembership[] = (agencyRes.data ?? [])
    .filter((r) => r.agency)
    .map((r) => ({ role: r.role, agency: r.agency as Agency }));
  const clients: ClientMembership[] = (clientRes.data ?? [])
    .filter((r) => r.client && r.client.agency)
    .map((r) => {
      const c = r.client!;
      return {
        role: r.role,
        client: { id: c.id, name: c.name, slug: c.slug, logo_url: c.logo_url },
        agency: c.agency!,
      };
    });
  return { agencies, clients };
});

/** Where a signed-in user should land. */
export async function homePathForUser(): Promise<string> {
  const { agencies, clients } = await getMemberships();
  if (agencies.length > 0) return "/app";
  const first = clients[0];
  if (first) return `/p/${first.agency.slug}/${first.client.slug}`;
  return "/onboarding";
}

/**
 * The active agency for /app pages. Uses the hp_agency cookie when it points
 * at an agency the user belongs to; otherwise the first membership.
 */
export const getActiveAgency = cache(async (): Promise<AgencyMembership | null> => {
  const { agencies } = await getMemberships();
  if (agencies.length === 0) return null;
  const store = await cookies();
  const wanted = store.get(ACTIVE_AGENCY_COOKIE)?.value;
  return agencies.find((m) => m.agency.id === wanted) ?? agencies[0] ?? null;
});

export type AgencyContext = { user: SessionUser; agency: Agency; role: AgencyRole };

/** Use in every /app page, layout and Server Action. */
export async function requireAgency(minRole: AgencyRole = "member"): Promise<AgencyContext> {
  const user = await requireUser("/app");
  const active = await getActiveAgency();
  if (!active) {
    const { clients } = await getMemberships();
    const first = clients[0];
    redirect(first ? `/p/${first.agency.slug}/${first.client.slug}` : "/onboarding");
  }
  if (!roleAtLeast(active.role, minRole)) {
    throw new AuthorizationError(`This action needs the ${minRole} role.`);
  }
  return { user, agency: active.agency, role: active.role };
}

export type PortalContext = {
  user: SessionUser;
  role: ClientRole | "agency";
  client: ClientMembership["client"];
  agency: ClientMembership["agency"];
};

/**
 * Portal access: client members of this client, or members of the owning
 * agency (so agencies can preview the portal). Anyone else gets a 404.
 * Cached per request: metadata, layout and page all call it.
 */
export const requirePortal = cache(async (agencySlug: string, clientSlug: string): Promise<PortalContext> => {
  const user = await requireUser(`/p/${agencySlug}/${clientSlug}`);
  const { agencies, clients } = await getMemberships();
  const cm = clients.find((c) => c.agency.slug === agencySlug && c.client.slug === clientSlug);
  if (cm) return { user, role: cm.role, client: cm.client, agency: cm.agency };

  const am = agencies.find((a) => a.agency.slug === agencySlug);
  if (am) {
    const supabase = await createClient();
    const { data } = await supabase
      .from("clients")
      .select("id, name, slug, logo_url")
      .eq("agency_id", am.agency.id)
      .eq("slug", clientSlug)
      .maybeSingle();
    if (data) {
      const a = am.agency;
      return {
        user,
        role: "agency",
        client: data,
        agency: { id: a.id, name: a.name, slug: a.slug, logo_url: a.logo_url, brand_color: a.brand_color },
      };
    }
  }
  notFound();
});

export class AuthorizationError extends Error {
  constructor(message = "You don't have permission to do that.") {
    super(message);
    this.name = "AuthorizationError";
  }
}
