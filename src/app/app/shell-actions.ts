"use server";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { ACTIVE_AGENCY_COOKIE, getMemberships, requireUser } from "@/server/auth";

export async function switchAgency(agencyId: string) {
  await requireUser();
  const id = z.string().uuid().parse(agencyId);
  const { agencies } = await getMemberships();
  if (!agencies.some((a) => a.agency.id === id)) return;
  (await cookies()).set(ACTIVE_AGENCY_COOKIE, id, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
  });
  const supabase = await createClient();
  const user = await requireUser();
  await supabase.from("profiles").update({ last_agency_id: id }).eq("id", user.id);
  redirect("/app");
}

export async function markAllNotificationsRead() {
  const user = await requireUser();
  const supabase = await createClient();
  await supabase.from("notifications").update({ read_at: new Date().toISOString() }).eq("user_id", user.id).is("read_at", null);
  revalidatePath("/app", "layout");
}
