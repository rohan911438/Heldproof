"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { fail, ok, userMessage, type ActionResult } from "@/lib/action";
import { createClient } from "@/lib/supabase/server";
import { requireAgency } from "@/server/auth";
import { deliverReport, generateReport, generateWeek } from "@/server/reports";

const week = z.iso.date();
const id = z.uuid();

async function ownReport(reportId: string, agencyId: string) {
  if (!id.safeParse(reportId).success) return null;
  const supabase = await createClient();
  const { data } = await supabase
    .from("reports")
    .select("id, status, client_id, period_start, agency_id")
    .eq("id", reportId)
    .maybeSingle();
  return data && data.agency_id === agencyId ? data : null;
}

export async function generateWeekAction(
  periodStart: string,
): Promise<ActionResult<{ created: number }>> {
  const ctx = await requireAgency();
  if (!week.safeParse(periodStart).success) return fail("Invalid week.");
  const r = await generateWeek(ctx.agency.id, periodStart, { spacingMs: 1500 });
  revalidatePath("/app/reports");
  if (r.created === 0 && r.failed === 0)
    return ok({ created: 0 }, "Drafts already exist for every client this week.");
  const extra = [
    r.template && `${r.template} used the template (AI unavailable)`,
    r.failed && `${r.failed} failed`,
  ]
    .filter(Boolean)
    .join(", ");
  return ok(
    { created: r.created },
    `${r.created} draft${r.created === 1 ? "" : "s"} ready${extra ? ` · ${extra}` : ""}`,
  );
}

export async function regenerateReport(reportId: string): Promise<ActionResult> {
  const ctx = await requireAgency();
  const r = await ownReport(reportId, ctx.agency.id);
  if (!r) return fail("Report not found.");
  if (r.status !== "draft") return fail("Only drafts can be regenerated.");
  const res = await generateReport(ctx.agency.id, r.client_id, r.period_start, { force: true });
  revalidatePath("/app/reports", "layout");
  return ok(
    undefined,
    "needsReview" in res && res.needsReview
      ? "New draft ready. Please check it before approving."
      : "New draft ready",
  );
}

export async function saveReport(reportId: string, markdown: string): Promise<ActionResult> {
  const ctx = await requireAgency();
  const r = await ownReport(reportId, ctx.agency.id);
  if (!r) return fail("Report not found.");
  if (r.status === "sent") return fail("This report was already sent.");
  const text = markdown.trim();
  if (text.length < 20) return fail("The report is too short.");
  if (text.length > 8000) return fail("The report is too long (8,000 characters max).");
  const supabase = await createClient();
  // A human edit clears the AI review flag: the person saving has read it.
  const { error } = await supabase
    .from("reports")
    .update({ final_markdown: text, needs_review: false, review_reason: null })
    .eq("id", r.id);
  if (error) return fail(userMessage(error));
  revalidatePath("/app/reports", "layout");
  return ok(undefined, "Saved");
}

async function approveAndSend(reportId: string, agencyId: string, userId: string) {
  const supabase = await createClient();
  await supabase
    .from("reports")
    .update({ status: "approved", approved_by: userId, approved_at: new Date().toISOString() })
    .eq("id", reportId)
    .eq("status", "draft");
  return deliverReport(reportId);
}

export async function sendReport(reportId: string): Promise<ActionResult<{ recipients: number }>> {
  const ctx = await requireAgency("admin");
  const r = await ownReport(reportId, ctx.agency.id);
  if (!r) return fail("Report not found.");
  if (r.status === "sent") return fail("Already sent.");
  try {
    const res = await approveAndSend(r.id, ctx.agency.id, ctx.user.id);
    revalidatePath("/app/reports", "layout");
    return ok(
      { recipients: res.sent },
      res.sent
        ? `Sent to ${res.sent} ${res.sent === 1 ? "person" : "people"} and published to the portal`
        : "Published to the portal (no portal users to email yet)",
    );
  } catch {
    return fail("Couldn't send the report. Please try again.");
  }
}

export async function sendAllApproved(
  periodStart: string,
  reportIds: string[],
): Promise<ActionResult<{ count: number }>> {
  const ctx = await requireAgency("admin");
  if (!week.safeParse(periodStart).success || !z.array(id).max(200).safeParse(reportIds).success)
    return fail("Invalid selection.");
  let count = 0;
  let failed = 0;
  for (const rid of reportIds) {
    const r = await ownReport(rid, ctx.agency.id);
    if (!r || r.status === "sent" || r.period_start !== periodStart) continue;
    try {
      await approveAndSend(r.id, ctx.agency.id, ctx.user.id);
      count++;
    } catch {
      failed++;
    }
  }
  revalidatePath("/app/reports", "layout");
  return failed
    ? fail(`${count} sent, ${failed} failed. Try the failed ones again.`)
    : ok({ count }, `${count} report${count === 1 ? "" : "s"} sent`);
}
