"use server";

import { revalidatePath } from "next/cache";
import { fail, ok, userMessage, type ActionResult } from "@/lib/action";
import { requireAgency } from "@/server/auth";
import { loadDemoData, removeDemoData, simulateActivity } from "@/server/demo";

export async function loadDemoAction(): Promise<ActionResult> {
  const ctx = await requireAgency("admin");
  try {
    const res = await loadDemoData(ctx);
    revalidatePath("/app", "layout");
    return ok(undefined, res.loaded ? "Demo data loaded. Have a look around!" : "Demo data is already loaded.");
  } catch (err) {
    console.error("[demo] load failed", err);
    return fail(userMessage(err, "We couldn't load the demo data. Please try again."));
  }
}

export async function removeDemoAction(): Promise<ActionResult> {
  const ctx = await requireAgency("admin");
  try {
    await removeDemoData(ctx);
    revalidatePath("/app", "layout");
    return ok(undefined, "Demo data removed.");
  } catch (err) {
    return fail(userMessage(err));
  }
}

export async function simulateActivityAction(): Promise<ActionResult> {
  const ctx = await requireAgency("admin");
  try {
    const res = await simulateActivity(ctx);
    revalidatePath("/app", "layout");
    return ok(undefined, `New activity for ${res.clientName}: a held meeting awaiting review and a new booking.`);
  } catch (err) {
    return fail(err instanceof Error ? err.message : userMessage(err));
  }
}
