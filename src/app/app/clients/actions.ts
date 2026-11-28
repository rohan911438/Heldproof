"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { fail, fromZod, ok, userMessage, type ActionResult } from "@/lib/action";
import { limit } from "@/lib/billing/plans";
import { BILLING_MODELS } from "@/lib/ledger/transitions";
import { createClient } from "@/lib/supabase/server";
import { slugify } from "@/lib/utils";
import { requireAgency } from "@/server/auth";
import { createInvite } from "@/server/invites";

const clientSchema = z.object({
  name: z.string().trim().min(1, { error: "Enter the client's name." }).max(120),
  website: z
    .string()
    .trim()
    .max(200)
    .optional()
    .transform((v) => (v ? (/^https?:\/\//.test(v) ? v : `https://${v}`) : undefined))
    .pipe(z.url({ error: "Enter a valid website." }).optional()),
  autoConfirmDays: z.coerce.number().int().min(1).max(30).default(3),
});

async function uniqueSlug(agencyId: string, name: string, excludeId?: string) {
  const supabase = await createClient();
  const base = slugify(name) || "client";
  const { data } = await supabase.from("clients").select("id, slug").eq("agency_id", agencyId).like("slug", `${base}%`);
  const taken = new Set((data ?? []).filter((c) => c.id !== excludeId).map((c) => c.slug));
  if (!taken.has(base)) return base;
  for (let i = 2; i < 500; i++) if (!taken.has(`${base}-${i}`)) return `${base}-${i}`;
  return `${base}-${Date.now().toString(36)}`;
}

export async function createClientAction(_: unknown, form: FormData): Promise<ActionResult<{ clientId: string }>> {
  const ctx = await requireAgency("admin");
  const parsed = clientSchema.safeParse({
    name: form.get("name"),
    website: form.get("website") || undefined,
    autoConfirmDays: form.get("autoConfirmDays") || 3,
  });
  if (!parsed.success) return fromZod(parsed.error);

  const supabase = await createClient();
  const { count } = await supabase
    .from("clients")
    .select("id", { count: "exact", head: true })
    .eq("agency_id", ctx.agency.id)
    .eq("is_demo", false)
    .neq("status", "archived");
  const max = limit(ctx.agency, "clients");
  if (Number.isFinite(max) && (count ?? 0) >= max) {
    return fail(`Your plan includes ${max} active client${max === 1 ? "" : "s"}. Upgrade or archive a client to add another.`);
  }

  const { data, error } = await supabase
    .from("clients")
    .insert({
      agency_id: ctx.agency.id,
      name: parsed.data.name,
      slug: await uniqueSlug(ctx.agency.id, parsed.data.name),
      website: parsed.data.website ?? null,
      auto_confirm_days: parsed.data.autoConfirmDays,
    })
    .select("id")
    .single();
  if (error || !data) return fail(userMessage(error));
  revalidatePath("/app", "layout");
  return ok({ clientId: data.id }, "Client added");
}

const updateSchema = clientSchema.extend({
  clientId: z.string().uuid(),
  status: z.enum(["active", "paused", "archived"]),
  portalEnabled: z.boolean(),
  reportRecipients: z
    .string()
    .optional()
    .transform((v) =>
      (v ?? "")
        .split(/[\s,;]+/)
        .map((e) => e.trim().toLowerCase())
        .filter(Boolean),
    )
    .pipe(z.array(z.email({ error: "One of the report recipients isn't a valid email." })).max(20)),
});

export async function updateClientAction(_: unknown, form: FormData): Promise<ActionResult> {
  const ctx = await requireAgency("admin");
  const parsed = updateSchema.safeParse({
    clientId: form.get("clientId"),
    name: form.get("name"),
    website: form.get("website") || undefined,
    autoConfirmDays: form.get("autoConfirmDays") || 3,
    status: form.get("status"),
    portalEnabled: form.get("portalEnabled") === "on",
    reportRecipients: form.get("reportRecipients") || "",
  });
  if (!parsed.success) return fromZod(parsed.error);
  const d = parsed.data;
  const supabase = await createClient();
  const { error } = await supabase
    .from("clients")
    .update({
      name: d.name,
      website: d.website ?? null,
      auto_confirm_days: d.autoConfirmDays,
      status: d.status,
      portal_enabled: d.portalEnabled,
      report_recipients: d.reportRecipients,
    })
    .eq("id", d.clientId)
    .eq("agency_id", ctx.agency.id);
  if (error) return fail(userMessage(error));
  revalidatePath("/app", "layout");
  return ok(undefined, "Client saved");
}

const ruleSchema = z
  .object({
    clientId: z.string().uuid(),
    model: z.enum(BILLING_MODELS),
    currency: z.enum(["USD", "EUR", "GBP", "CAD", "AUD"]).default("USD"),
    price: z.coerce.number().min(0).max(100_000).default(0),
    retainer: z.coerce.number().min(0).max(1_000_000).default(0),
    cap: z.coerce.number().min(0).max(10_000_000).optional(),
    effectiveFrom: z.iso.date({ error: "Choose a start date." }),
  })
  .superRefine((v, ctx) => {
    if ((v.model === "per_held" || v.model === "per_qualified" || v.model === "hybrid") && v.price <= 0) {
      ctx.addIssue({ code: "custom", path: ["price"], message: "Enter the price per meeting." });
    }
    if ((v.model === "retainer" || v.model === "hybrid") && v.retainer <= 0) {
      ctx.addIssue({ code: "custom", path: ["retainer"], message: "Enter the monthly retainer." });
    }
  });

export async function saveBillingRule(_: unknown, form: FormData): Promise<ActionResult> {
  const ctx = await requireAgency("admin");
  const parsed = ruleSchema.safeParse({
    clientId: form.get("clientId"),
    model: form.get("model"),
    currency: form.get("currency") || "USD",
    price: form.get("price") || 0,
    retainer: form.get("retainer") || 0,
    cap: form.get("cap") || undefined,
    effectiveFrom: form.get("effectiveFrom"),
  });
  if (!parsed.success) return fromZod(parsed.error);
  const d = parsed.data;
  const supabase = await createClient();
  const { data: client } = await supabase.from("clients").select("id").eq("id", d.clientId).eq("agency_id", ctx.agency.id).maybeSingle();
  if (!client) return fail("Client not found.");
  const { error } = await supabase.from("billing_rules").insert({
    client_id: d.clientId,
    model: d.model,
    currency: d.currency,
    price_per_meeting_cents: Math.round(d.price * 100),
    retainer_cents: Math.round(d.retainer * 100),
    monthly_cap_cents: d.cap ? Math.round(d.cap * 100) : null,
    effective_from: d.effectiveFrom,
    created_by: ctx.user.id,
  });
  if (error) return fail(userMessage(error));
  revalidatePath(`/app/clients/${d.clientId}`);
  return ok(undefined, "Billing rule saved. It applies to meetings from the start date.");
}

export async function mapCampaign(campaignId: string, clientId: string | null): Promise<ActionResult> {
  const ctx = await requireAgency("admin");
  const ids = z.object({ campaignId: z.string().uuid(), clientId: z.string().uuid().nullable() }).safeParse({ campaignId, clientId });
  if (!ids.success) return fail("Invalid selection.");
  const supabase = await createClient();
  if (clientId) {
    const { data: c } = await supabase.from("clients").select("id").eq("id", clientId).eq("agency_id", ctx.agency.id).maybeSingle();
    if (!c) return fail("Client not found.");
  }
  const { error } = await supabase.from("campaigns").update({ client_id: clientId }).eq("id", campaignId).eq("agency_id", ctx.agency.id);
  if (error) return fail(userMessage(error));
  revalidatePath("/app", "layout");
  return ok(undefined, clientId ? "Campaign mapped" : "Campaign unmapped");
}

export async function inviteClientUser(_: unknown, form: FormData): Promise<ActionResult> {
  const ctx = await requireAgency("admin");
  const parsed = z
    .object({
      clientId: z.string().uuid(),
      email: z.email({ error: "Enter a valid email." }).trim().toLowerCase(),
      role: z.enum(["approver", "viewer"]),
    })
    .safeParse({ clientId: form.get("clientId"), email: form.get("email"), role: form.get("role") || "approver" });
  if (!parsed.success) return fromZod(parsed.error);
  const supabase = await createClient();
  const { data: client } = await supabase.from("clients").select("id").eq("id", parsed.data.clientId).eq("agency_id", ctx.agency.id).maybeSingle();
  if (!client) return fail("Client not found.");
  try {
    await createInvite(ctx, { kind: "client", email: parsed.data.email, clientId: parsed.data.clientId, role: parsed.data.role });
  } catch (err) {
    return fail(userMessage(err));
  }
  revalidatePath(`/app/clients/${parsed.data.clientId}`);
  return ok(undefined, `Invite sent to ${parsed.data.email}`);
}

export async function revokeInvite(inviteId: string): Promise<ActionResult> {
  const ctx = await requireAgency("admin");
  const supabase = await createClient();
  const { error } = await supabase.from("invites").update({ revoked_at: new Date().toISOString() }).eq("id", inviteId).eq("agency_id", ctx.agency.id);
  if (error) return fail(userMessage(error));
  revalidatePath("/app", "layout");
  return ok(undefined, "Invite revoked");
}

export async function removeClientMember(memberId: string): Promise<ActionResult> {
  await requireAgency("admin");
  const supabase = await createClient();
  const { error } = await supabase.from("client_members").delete().eq("id", memberId);
  if (error) return fail(userMessage(error));
  revalidatePath("/app", "layout");
  return ok(undefined, "Access removed");
}
