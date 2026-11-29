"use server";

import { revalidatePath } from "next/cache";
import { isSafeSvg } from "@/lib/uploads";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { fail, fromZod, ok, userMessage, type ActionResult } from "@/lib/action";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { requireAgency, requireUser } from "@/server/auth";
import { createInvite } from "@/server/invites";

const TIMEZONES = Intl.supportedValuesOf("timeZone");

const agencySchema = z.object({
  name: z.string().trim().min(2, { error: "Enter your agency's name." }).max(80),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .min(3, { error: "Use at least 3 characters." })
    .max(40)
    .regex(/^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/, {
      error: "Use lowercase letters, numbers and dashes.",
    }),
  timezone: z
    .string()
    .refine((tz) => tz === "UTC" || TIMEZONES.includes(tz), { error: "Choose a timezone." }),
  brandColor: z.string().regex(/^#[0-9a-fA-F]{6}$/, { error: "Use a hex colour like #0f7a52." }),
  invoicePrefix: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9]{2,8}$/, { error: "2–8 letters or numbers." }),
});

export async function updateAgency(_: unknown, form: FormData): Promise<ActionResult> {
  const ctx = await requireAgency("admin");
  const parsed = agencySchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return fromZod(parsed.error);
  const d = parsed.data;
  const supabase = await createClient();
  const { error } = await supabase
    .from("agencies")
    .update({
      name: d.name,
      slug: d.slug,
      timezone: d.timezone,
      brand_color: d.brandColor,
      invoice_prefix: d.invoicePrefix,
    })
    .eq("id", ctx.agency.id);
  if (error) {
    if (error.code === "23505")
      return fail("That workspace URL is taken.", { slug: ["That workspace URL is taken."] });
    return fail(userMessage(error));
  }
  revalidatePath("/app", "layout");
  return ok(undefined, "Workspace saved");
}

const LOGO_TYPES = ["image/png", "image/jpeg", "image/svg+xml", "image/webp"];

export async function uploadLogo(_: unknown, form: FormData): Promise<ActionResult> {
  const ctx = await requireAgency("admin");
  const file = form.get("logo");
  if (!(file instanceof File) || file.size === 0) return fail("Choose an image.");
  if (!LOGO_TYPES.includes(file.type)) return fail("Use a PNG, JPG, SVG or WebP image.");
  if (file.size > 1024 * 1024) return fail("Logos can be up to 1 MB.");
  if (file.type === "image/svg+xml" && !isSafeSvg(await file.text())) return fail("This SVG contains scripts or links we can't accept. Export it as a plain SVG or PNG.");
  const ext = file.type.split("/")[1]!.replace("svg+xml", "svg").replace("jpeg", "jpg");
  const path = `${ctx.agency.id}/logo-${Date.now()}.${ext}`;
  const admin = createAdminClient();
  const { error } = await admin.storage
    .from("logos")
    .upload(path, file, { contentType: file.type, upsert: true });
  if (error) return fail("Upload failed. Please try again.");
  const { data } = admin.storage.from("logos").getPublicUrl(path);
  const supabase = await createClient();
  await supabase.from("agencies").update({ logo_url: data.publicUrl }).eq("id", ctx.agency.id);
  revalidatePath("/app", "layout");
  return ok(undefined, "Logo updated");
}

export async function removeLogo(): Promise<ActionResult> {
  const ctx = await requireAgency("admin");
  const supabase = await createClient();
  await supabase.from("agencies").update({ logo_url: null }).eq("id", ctx.agency.id);
  revalidatePath("/app", "layout");
  return ok(undefined, "Logo removed");
}

export async function inviteTeammate(_: unknown, form: FormData): Promise<ActionResult> {
  const ctx = await requireAgency("admin");
  const parsed = z
    .object({
      email: z.email({ error: "Enter a valid email." }).trim().toLowerCase(),
      role: z.enum(["admin", "member"]),
    })
    .safeParse({ email: form.get("email"), role: form.get("role") || "member" });
  if (!parsed.success) return fromZod(parsed.error);
  const supabase = await createClient();
  const { data: existing } = await supabase
    .from("profiles")
    .select("id")
    .ilike("email", parsed.data.email)
    .maybeSingle();
  if (existing) {
    const { data: member } = await supabase
      .from("agency_members")
      .select("id")
      .eq("agency_id", ctx.agency.id)
      .eq("user_id", existing.id)
      .maybeSingle();
    if (member)
      return fail("That person is already on your team.", { email: ["Already on your team."] });
  }
  try {
    await createInvite(ctx, { kind: "team", email: parsed.data.email, role: parsed.data.role });
  } catch (err) {
    return fail(userMessage(err));
  }
  revalidatePath("/app/settings/team");
  return ok(undefined, `Invite sent to ${parsed.data.email}`);
}

export async function changeMemberRole(
  memberId: string,
  role: "admin" | "member",
): Promise<ActionResult> {
  await requireAgency("admin");
  if (!["admin", "member"].includes(role)) return fail("Invalid role.");
  const supabase = await createClient();
  const { error, count } = await supabase
    .from("agency_members")
    .update({ role }, { count: "exact" })
    .eq("id", memberId);
  if (error) return fail(userMessage(error));
  if (!count) return fail("You can't change the owner's role.");
  revalidatePath("/app/settings/team");
  return ok(undefined, "Role updated");
}

export async function removeMember(memberId: string): Promise<ActionResult> {
  const ctx = await requireAgency("admin");
  const supabase = await createClient();
  const { data: m } = await supabase
    .from("agency_members")
    .select("user_id, role")
    .eq("id", memberId)
    .eq("agency_id", ctx.agency.id)
    .maybeSingle();
  if (!m) return fail("Member not found.");
  if (m.role === "owner") return fail("The owner can't be removed. Transfer ownership first.");
  if (m.user_id === ctx.user.id) return fail("Use “Leave workspace” to remove yourself.");
  const { error } = await supabase.from("agency_members").delete().eq("id", memberId);
  if (error) return fail(userMessage(error));
  revalidatePath("/app/settings/team");
  return ok(undefined, "Removed from the team");
}

export async function revokeTeamInvite(inviteId: string): Promise<ActionResult> {
  const ctx = await requireAgency("admin");
  const supabase = await createClient();
  const { error } = await supabase
    .from("invites")
    .update({ revoked_at: new Date().toISOString() })
    .eq("id", inviteId)
    .eq("agency_id", ctx.agency.id);
  if (error) return fail(userMessage(error));
  revalidatePath("/app/settings/team");
  return ok(undefined, "Invite revoked");
}

export async function leaveWorkspace(): Promise<ActionResult> {
  const ctx = await requireAgency();
  if (ctx.role === "owner")
    return fail("Owners can't leave. Transfer ownership or delete the workspace.");
  const supabase = await createClient();
  const { error } = await supabase
    .from("agency_members")
    .delete()
    .eq("agency_id", ctx.agency.id)
    .eq("user_id", ctx.user.id);
  if (error) return fail(userMessage(error));
  (await cookies()).delete("hp_agency");
  redirect("/after-login");
}

export async function deleteWorkspace(confirmSlug: string): Promise<ActionResult> {
  const ctx = await requireAgency("owner");
  if (confirmSlug.trim() !== ctx.agency.slug)
    return fail("Type the workspace URL exactly to confirm.");
  const supabase = await createClient();
  const { error } = await supabase.rpc("delete_agency", { p_agency_id: ctx.agency.id });
  if (error) return fail(userMessage(error));
  (await cookies()).delete("hp_agency");
  redirect("/after-login");
}

const profileSchema = z.object({
  fullName: z.string().trim().min(1, { error: "Enter your name." }).max(80),
});

export async function updateProfile(_: unknown, form: FormData): Promise<ActionResult> {
  const user = await requireUser();
  const parsed = profileSchema.safeParse({ fullName: form.get("fullName") });
  if (!parsed.success) return fromZod(parsed.error);
  const supabase = await createClient();
  const { error } = await supabase
    .from("profiles")
    .update({ full_name: parsed.data.fullName })
    .eq("id", user.id);
  if (error) return fail(userMessage(error));
  await supabase.auth.updateUser({ data: { full_name: parsed.data.fullName } });
  revalidatePath("/app", "layout");
  return ok(undefined, "Profile saved");
}

export async function changePassword(_: unknown, form: FormData): Promise<ActionResult> {
  await requireUser();
  const parsed = z
    .object({
      password: z.string().min(10, { error: "Use at least 10 characters." }).max(128),
      confirm: z.string(),
    })
    .refine((v) => v.password === v.confirm, { path: ["confirm"], error: "Passwords don't match." })
    .safeParse({ password: form.get("password"), confirm: form.get("confirm") });
  if (!parsed.success) return fromZod(parsed.error);
  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error)
    return fail(
      error.message.includes("different")
        ? "Choose a password you haven't used before."
        : "Couldn't change your password. Try again.",
    );
  return ok(undefined, "Password changed");
}

export async function updateEmailPreferences(_: unknown, form: FormData): Promise<ActionResult> {
  const user = await requireUser();
  const supabase = await createClient();
  const { error } = await supabase.from("email_preferences").upsert(
    {
      user_id: user.id,
      weekly_digest: form.get("weekly_digest") === "on",
      product_updates: form.get("product_updates") === "on",
      report_copies: form.get("report_copies") === "on",
    },
    { onConflict: "user_id" },
  );
  if (error) return fail(userMessage(error));
  return ok(undefined, "Email preferences saved");
}

const reportSettingsSchema = z.object({
  tone: z.enum(["warm", "direct", "formal"]),
  signature: z.string().trim().max(300, { error: "Keep the signature under 300 characters." }),
  autoSend: z.boolean(),
});

export async function updateReportSettings(_: unknown, form: FormData): Promise<ActionResult> {
  const ctx = await requireAgency("admin");
  const parsed = reportSettingsSchema.safeParse({
    tone: form.get("tone"),
    signature: form.get("signature") ?? "",
    autoSend: form.get("autoSend") === "on",
  });
  if (!parsed.success) return fromZod(parsed.error);
  const supabase = await createClient();
  const { data: a } = await supabase
    .from("agencies")
    .select("settings")
    .eq("id", ctx.agency.id)
    .single();
  const settings = {
    ...((a?.settings as Record<string, unknown> | null) ?? {}),
    reports: parsed.data,
  };
  const { error } = await supabase.from("agencies").update({ settings }).eq("id", ctx.agency.id);
  if (error) return fail(userMessage(error));
  revalidatePath("/app/settings");
  return ok(undefined, "Report settings saved");
}
