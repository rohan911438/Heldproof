"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requireAgency } from "@/server/auth";

export async function dismissChecklist() {
  const { agency } = await requireAgency();
  const supabase = await createClient();
  const current = (agency.onboarding ?? {}) as Record<string, unknown>;
  await supabase.from("agencies").update({ onboarding: { ...current, dismissed: true } }).eq("id", agency.id);
  revalidatePath("/app");
}
