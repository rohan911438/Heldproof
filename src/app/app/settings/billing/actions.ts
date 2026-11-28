"use server";

import { fail, type ActionResult } from "@/lib/action";
import type { PlanId } from "@/lib/billing/plans";
import { requireAgency } from "@/server/auth";

/**
 * Starts a hosted checkout for the chosen plan. The payment provider
 * integration (Lemon Squeezy) is built in prompt 14; until its env vars
 * are set this returns a clear message instead of a broken redirect.
 */
export async function startCheckout(
  plan: Exclude<PlanId, "free">,
): Promise<ActionResult<{ url: string }>> {
  await requireAgency("admin");
  if (!["starter", "growth", "scale"].includes(plan)) return fail("Unknown plan.");
  if (!process.env.LEMONSQUEEZY_API_KEY) {
    return fail("Online checkout isn't switched on yet. Email us and we'll upgrade you by hand.");
  }
  return fail("Checkout is being set up. Please try again shortly.");
}
