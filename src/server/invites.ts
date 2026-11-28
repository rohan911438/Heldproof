import "server-only";
import { randomToken, sha256Hex } from "@/lib/crypto";
import { clientInviteEmail, teamInviteEmail } from "@/lib/email/templates";
import { sendEmail } from "@/lib/email/send";
import { siteUrl } from "@/lib/site";
import { createAdminClient } from "@/lib/supabase/admin";
import type { AgencyContext, AgencyRole, ClientRole } from "./auth";

export type InviteTarget =
  | { kind: "team"; email: string; role: Exclude<AgencyRole, "owner"> }
  | { kind: "client"; email: string; clientId: string; role: ClientRole };

async function inviterName(userId: string, fallback: string) {
  const admin = createAdminClient();
  const { data } = await admin.from("profiles").select("full_name, email").eq("id", userId).maybeSingle();
  return data?.full_name || data?.email || fallback;
}

/** Creates an invite and emails it. Caller must have checked permissions. */
export async function createInvite(ctx: AgencyContext, target: InviteTarget) {
  const admin = createAdminClient();
  const email = target.email.trim().toLowerCase();
  const token = randomToken();
  const tokenHash = await sha256Hex(token);

  // Revoke older pending invites for the same person and target.
  let revoke = admin
    .from("invites")
    .update({ revoked_at: new Date().toISOString() })
    .eq("agency_id", ctx.agency.id)
    .eq("email", email)
    .is("accepted_at", null)
    .is("revoked_at", null);
  revoke = target.kind === "client" ? revoke.eq("client_id", target.clientId) : revoke.is("client_id", null);
  await revoke;

  const { data: invite, error } = await admin
    .from("invites")
    .insert({
      agency_id: ctx.agency.id,
      email,
      token_hash: tokenHash,
      invited_by: ctx.user.id,
      ...(target.kind === "team"
        ? { agency_role: target.role }
        : { client_id: target.clientId, client_role: target.role }),
    })
    .select("id")
    .single();
  if (error || !invite) throw error ?? new Error("Could not create invite");

  const url = `${siteUrl()}/invite/${token}`;
  const name = await inviterName(ctx.user.id, ctx.agency.name);
  let emailStatus: string;
  if (target.kind === "team") {
    emailStatus = (
      await sendEmail({
        to: email,
        template: "team_invite",
        kind: "invite",
        agencyId: ctx.agency.id,
        email: teamInviteEmail({ agencyName: ctx.agency.name, inviterName: name, role: target.role, url }),
      })
    ).status;
  } else {
    const { data: client } = await admin.from("clients").select("name, is_demo").eq("id", target.clientId).single();
    emailStatus = (
      await sendEmail({
        to: email,
        template: "client_invite",
        kind: "invite",
        agencyId: ctx.agency.id,
        isDemo: client?.is_demo,
        email: clientInviteEmail({
          brand: { name: ctx.agency.name, logoUrl: ctx.agency.logo_url, color: ctx.agency.brand_color },
          clientName: client?.name ?? "your company",
          inviterName: name,
          url,
        }),
      })
    ).status;
  }
  return { inviteId: invite.id, url, emailStatus };
}

export type InvitePreview =
  | { status: "invalid" | "expired" | "used" | "revoked" }
  | {
      status: "valid";
      id: string;
      email: string;
      agencyName: string;
      agencySlug: string;
      clientName: string | null;
      clientSlug: string | null;
      role: string;
      kind: "team" | "client";
    };

export async function previewInvite(token: string): Promise<InvitePreview> {
  if (!token || token.length < 20 || token.length > 100) return { status: "invalid" };
  const admin = createAdminClient();
  const { data } = await admin
    .from("invites")
    .select("id, email, agency_role, client_role, expires_at, accepted_at, revoked_at, agency:agencies(name, slug), client:clients(name, slug)")
    .eq("token_hash", await sha256Hex(token))
    .maybeSingle();
  if (!data) return { status: "invalid" };
  if (data.revoked_at) return { status: "revoked" };
  if (data.accepted_at) return { status: "used" };
  if (new Date(data.expires_at) < new Date()) return { status: "expired" };
  return {
    status: "valid",
    id: data.id,
    email: data.email,
    agencyName: data.agency?.name ?? "an agency",
    agencySlug: data.agency?.slug ?? "",
    clientName: data.client?.name ?? null,
    clientSlug: data.client?.slug ?? null,
    role: (data.agency_role ?? data.client_role ?? "member") as string,
    kind: data.client ? "client" : "team",
  };
}

/** Accepts an invite for the signed-in user. Returns where to go next. */
export async function acceptInvite(token: string, user: { id: string; email: string }) {
  const preview = await previewInvite(token);
  if (preview.status !== "valid") return { ok: false as const, error: preview.status };
  if (preview.email.toLowerCase() !== user.email.toLowerCase()) {
    return { ok: false as const, error: "wrong_email" as const, inviteEmail: preview.email };
  }
  const admin = createAdminClient();
  const { data: invite } = await admin
    .from("invites")
    .select("agency_id, client_id, agency_role, client_role")
    .eq("id", preview.id)
    .single();
  if (!invite) return { ok: false as const, error: "invalid" as const };

  if (invite.client_id && invite.client_role) {
    const { error } = await admin
      .from("client_members")
      .upsert({ client_id: invite.client_id, user_id: user.id, role: invite.client_role }, { onConflict: "client_id,user_id" });
    if (error) throw error;
  } else if (invite.agency_role) {
    const { data: existing } = await admin
      .from("agency_members")
      .select("id")
      .eq("agency_id", invite.agency_id)
      .eq("user_id", user.id)
      .maybeSingle();
    if (!existing) {
      const { error } = await admin
        .from("agency_members")
        .insert({ agency_id: invite.agency_id, user_id: user.id, role: invite.agency_role });
      if (error) throw error;
    }
  }
  // Single use: mark accepted only if still pending (guards against double-clicks).
  await admin.from("invites").update({ accepted_at: new Date().toISOString() }).eq("id", preview.id).is("accepted_at", null);

  const next =
    preview.kind === "client" ? `/p/${preview.agencySlug}/${preview.clientSlug}` : "/app";
  return { ok: true as const, next, agencyId: invite.agency_id, kind: preview.kind };
}
