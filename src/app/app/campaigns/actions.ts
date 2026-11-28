"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { fail, ok, type ActionResult } from "@/lib/action";
import { requireAgency } from "@/server/auth";
import { assignCampaigns } from "@/server/campaigns";

const schema = z.object({
  campaignIds: z.array(z.uuid()).min(1).max(500),
  clientId: z.uuid().nullable(),
});

export async function assignCampaignsAction(
  campaignIds: string[],
  clientId: string | null,
): Promise<ActionResult<{ count: number }>> {
  const ctx = await requireAgency("admin");
  const parsed = schema.safeParse({ campaignIds, clientId });
  if (!parsed.success) return fail("Pick at least one campaign.");
  try {
    const count = await assignCampaigns(
      ctx.agency.id,
      parsed.data.campaignIds,
      parsed.data.clientId,
    );
    revalidatePath("/app", "layout");
    return ok(
      { count },
      clientId
        ? `${count} campaign${count === 1 ? "" : "s"} assigned`
        : `${count} campaign${count === 1 ? "" : "s"} unassigned`,
    );
  } catch (e) {
    return fail(
      e instanceof Error && e.message === "Client not found"
        ? "Client not found."
        : "Couldn't update campaigns. Please try again.",
    );
  }
}

const pairs = z
  .array(z.object({ campaignId: z.uuid(), clientId: z.uuid() }))
  .min(1)
  .max(500);

export async function applySuggestionsAction(
  input: { campaignId: string; clientId: string }[],
): Promise<ActionResult<{ count: number }>> {
  const ctx = await requireAgency("admin");
  const parsed = pairs.safeParse(input);
  if (!parsed.success) return fail("Nothing to apply.");
  const byClient = new Map<string, string[]>();
  for (const p of parsed.data)
    byClient.set(p.clientId, [...(byClient.get(p.clientId) ?? []), p.campaignId]);
  let count = 0;
  try {
    for (const [clientId, ids] of byClient)
      count += await assignCampaigns(ctx.agency.id, ids, clientId);
  } catch {
    return fail("Some campaigns couldn't be assigned. Refresh and try again.");
  }
  revalidatePath("/app", "layout");
  return ok({ count }, `${count} suggestion${count === 1 ? "" : "s"} applied`);
}
