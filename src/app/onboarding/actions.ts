"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { fail, fromZod, userMessage, type ActionResult } from "@/lib/action";
import { createClient } from "@/lib/supabase/server";
import { slugify } from "@/lib/utils";
import { ACTIVE_AGENCY_COOKIE, requireUser } from "@/server/auth";

const schema = z.object({
  name: z.string().trim().min(2, { error: "Enter your agency's name." }).max(120),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9](?:[a-z0-9-]{1,46}[a-z0-9])$/, {
      error: "Use 3–48 lowercase letters, numbers or dashes.",
    }),
  timezone: z.string().trim().max(64).default("UTC"),
  clientCount: z.enum(["1-3", "4-10", "11-20", "20+"]).optional(),
  tools: z.array(z.enum(["smartlead", "instantly", "heyreach", "emailbison", "other"])).default([]),
  pricingModel: z.enum(["per_meeting", "retainer", "hybrid", "unsure"]).optional(),
});

export async function createAgency(_: unknown, form: FormData): Promise<ActionResult> {
  await requireUser("/onboarding");
  const rawSlug = String(form.get("slug") ?? "") || slugify(String(form.get("name") ?? ""));
  const parsed = schema.safeParse({
    name: form.get("name"),
    slug: rawSlug,
    timezone: form.get("timezone") || "UTC",
    clientCount: form.get("clientCount") || undefined,
    tools: form.getAll("tools"),
    pricingModel: form.get("pricingModel") || undefined,
  });
  if (!parsed.success) return fromZod(parsed.error);

  const supabase = await createClient();
  const { data: agencyId, error } = await supabase.rpc("create_agency", {
    p_name: parsed.data.name,
    p_slug: parsed.data.slug,
    p_timezone: parsed.data.timezone,
  });
  if (error || !agencyId) {
    if (error?.code === "23505") {
      return fail("That URL is taken. Try another.", { slug: ["That URL is taken. Try another."] });
    }
    return fail(userMessage(error));
  }

  await supabase
    .from("agencies")
    .update({
      onboarding: {
        answers: {
          clientCount: parsed.data.clientCount ?? null,
          tools: parsed.data.tools,
          pricingModel: parsed.data.pricingModel ?? null,
        },
      },
    })
    .eq("id", agencyId);

  (await cookies()).set(ACTIVE_AGENCY_COOKIE, agencyId, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
  });
  redirect("/app?welcome=1");
}
