"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { fail, ok, userMessage, type ActionResult } from "@/lib/action";
import { NOT_QUALIFIED_REASONS } from "@/lib/ledger/transitions";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { requirePortal } from "@/server/auth";
import { notifyAgency } from "@/server/notify";

const reviewSchema = z.discriminatedUnion("decision", [
  z.object({ decision: z.literal("qualified"), meetingId: z.uuid() }),
  z.object({
    decision: z.literal("not_qualified"),
    meetingId: z.uuid(),
    reason: z.enum(NOT_QUALIFIED_REASONS),
    note: z.string().trim().max(1000).optional(),
  }),
  z.object({
    decision: z.literal("dispute"),
    meetingId: z.uuid(),
    note: z
      .string()
      .trim()
      .min(5, { error: "Tell them what's wrong (a sentence is fine)." })
      .max(2000),
  }),
]);

type Slugs = { agencySlug: string; clientSlug: string };

async function approverCtx(slugs: Slugs) {
  const ctx = await requirePortal(slugs.agencySlug, slugs.clientSlug);
  if (ctx.role !== "approver")
    return {
      ctx,
      error:
        ctx.role === "agency"
          ? "You're previewing the portal as the agency. Only your client can review meetings."
          : "Only approvers can review meetings. Ask your admin for access.",
    };
  return { ctx, error: null };
}

export async function reviewMeeting(
  slugs: Slugs,
  input: z.input<typeof reviewSchema>,
): Promise<ActionResult> {
  const { ctx, error: denied } = await approverCtx(slugs);
  if (denied) return fail(denied);
  const parsed = reviewSchema.safeParse(input);
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Please check your answer.");
  const d = parsed.data;

  const supabase = await createClient();
  const { data: m } = await supabase
    .from("meetings")
    .select("id, client_id, agency_id, lead:leads(full_name)")
    .eq("id", d.meetingId)
    .maybeSingle();
  if (!m || m.client_id !== ctx.client.id) return fail("Meeting not found.");

  // Role was checked above; the SQL function re-checks that this user is an approver.
  // Service role + explicit actor so people who are also agency members act as the client here.
  const admin = createAdminClient();
  const { error } = await admin.rpc("transition_meeting", {
    p_meeting_id: d.meetingId,
    p_actor: "client_user",
    p_actor_id: ctx.user.id,
    p_metadata: { via: "portal" },
    p_to_state:
      d.decision === "qualified"
        ? "client_verified"
        : d.decision === "not_qualified"
          ? "not_qualified"
          : "disputed",
    p_reason: d.decision === "not_qualified" ? d.reason : undefined,
    p_note: d.decision === "qualified" ? undefined : d.note || undefined,
    p_verified_via: d.decision === "qualified" ? "portal" : undefined,
  });
  if (error) return fail(userMessage(error));

  // Other approvers' email links for this meeting are no longer needed.
  await admin
    .from("verification_tokens")
    .update({ used_at: new Date().toISOString(), used_action: "superseded" })
    .eq("meeting_id", d.meetingId)
    .is("used_at", null);

  if (d.decision !== "qualified") {
    const lead = (m.lead as { full_name: string | null } | null)?.full_name;
    await notifyAgency(m.agency_id, {
      type: d.decision === "dispute" ? "meeting_disputed" : "meeting_not_qualified",
      title: `${ctx.client.name}: ${d.decision === "dispute" ? "meeting disputed" : "meeting marked not a fit"}`,
      body: lead ?? undefined,
      href: `/app/meetings?meeting=${d.meetingId}`,
    });
  }
  revalidatePath(`/p/${slugs.agencySlug}/${slugs.clientSlug}`, "layout");
  return ok(
    undefined,
    d.decision === "qualified"
      ? "Marked as qualified"
      : d.decision === "dispute"
        ? "Sent to the agency"
        : "Thanks for the feedback",
  );
}

export async function undoReview(slugs: Slugs, meetingId: string): Promise<ActionResult> {
  const { ctx, error: denied } = await approverCtx(slugs);
  if (denied) return fail(denied);
  if (!z.uuid().safeParse(meetingId).success) return fail("Meeting not found.");
  const supabase = await createClient();
  const { data: m } = await supabase
    .from("meetings")
    .select("client_id")
    .eq("id", meetingId)
    .maybeSingle();
  if (!m || m.client_id !== ctx.client.id) return fail("Meeting not found.");
  const { error } = await createAdminClient().rpc("undo_client_review", {
    p_meeting_id: meetingId,
    p_actor_id: ctx.user.id,
  });
  if (error) return fail(userMessage(error, "That can't be undone any more."));
  revalidatePath(`/p/${slugs.agencySlug}/${slugs.clientSlug}`, "layout");
  return ok(undefined, "Undone");
}

export async function addPortalComment(
  slugs: Slugs,
  disputeId: string,
  body: string,
): Promise<ActionResult> {
  const ctx = await requirePortal(slugs.agencySlug, slugs.clientSlug);
  if (ctx.role === "agency" || ctx.role === "viewer") return fail("Only approvers can reply.");
  const text = body.trim();
  if (text.length < 1 || text.length > 2000) return fail("Write a short reply first.");
  const supabase = await createClient();
  const { error } = await supabase
    .from("dispute_comments")
    .insert({
      dispute_id: disputeId,
      author_id: ctx.user.id,
      author_type: "client_user",
      body: text,
    });
  if (error) return fail(userMessage(error));
  revalidatePath(`/p/${slugs.agencySlug}/${slugs.clientSlug}`, "layout");
  return ok(undefined, "Reply sent");
}
