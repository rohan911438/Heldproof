"use server";

import { mapPool } from "@/lib/concurrency";
import { evidenceContentType } from "@/lib/uploads";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { fail, fromZod, ok, userMessage, type ActionResult } from "@/lib/action";
import { MEETING_STATES, NOT_QUALIFIED_REASONS, missingRequirements, type MeetingState } from "@/lib/ledger/transitions";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { requireAgency } from "@/server/auth";
import { notifyAgency } from "@/server/notify";
import { sendVerificationRequests } from "@/server/verification";

const transitionSchema = z.object({
  meetingId: z.string().uuid(),
  to: z.enum(MEETING_STATES),
  note: z.string().trim().max(2000).optional().nullable(),
  reason: z.enum(NOT_QUALIFIED_REASONS).optional().nullable(),
  heldAt: z.string().datetime({ offset: true }).optional().nullable(),
  newScheduledFor: z.string().datetime({ offset: true }).optional().nullable(),
});

export type TransitionInput = z.input<typeof transitionSchema>;

export async function transitionMeeting(input: TransitionInput): Promise<ActionResult<{ newMeetingId?: string }>> {
  const ctx = await requireAgency();
  const parsed = transitionSchema.safeParse(input);
  if (!parsed.success) return fromZod(parsed.error);
  const d = parsed.data;

  const supabase = await createClient();
  const { data: current } = await supabase.from("meetings").select("state, agency_id").eq("id", d.meetingId).maybeSingle();
  if (!current || current.agency_id !== ctx.agency.id) return fail("Meeting not found.");
  const missing = missingRequirements(current.state as MeetingState, d.to, {
    note: d.note,
    reason: d.reason,
    newScheduledFor: d.newScheduledFor,
  });
  if (missing.length) return fail(missing[0]!);

  const { data, error } = await supabase.rpc("transition_meeting", {
    p_meeting_id: d.meetingId,
    p_to_state: d.to,
    p_note: d.note ?? undefined,
    p_reason: d.reason ?? undefined,
    p_held_at: d.heldAt ?? undefined,
    p_new_scheduled_for: d.newScheduledFor ?? undefined,
  });
  if (error) return fail(userMessage(error));

  if (d.to === "held") await sendVerificationRequests([d.meetingId]);
  if (d.to === "disputed") {
    await notifyAgency(ctx.agency.id, { type: "dispute_opened", title: "Dispute opened", body: d.note ?? undefined, href: `/app/meetings?meeting=${d.meetingId}` }, { exceptUserId: ctx.user.id });
  }
  revalidatePath("/app", "layout");
  const result = data as { new_meeting_id?: string } | null;
  return ok({ newMeetingId: result?.new_meeting_id ?? undefined }, "Meeting updated");
}

export async function bulkTransition(meetingIds: string[], to: "held" | "no_show"): Promise<ActionResult<{ done: number; failed: number }>> {
  await requireAgency();
  const ids = z.array(z.string().uuid()).min(1).max(100).safeParse(meetingIds);
  if (!ids.success) return fail("Select at least one meeting.");
  const supabase = await createClient();
  // Each transition is its own row-locked RPC, so a small parallel pool is safe and ~6x faster than one-by-one.
  const outcomes = await mapPool(ids.data, 6, async (id) => {
    const { error } = await supabase.rpc("transition_meeting", { p_meeting_id: id, p_to_state: to });
    return !error;
  });
  const succeeded = ids.data.filter((_, i) => outcomes[i]);
  const done = succeeded.length;
  const held = to === "held" ? succeeded : [];
  if (held.length) await sendVerificationRequests(held);
  revalidatePath("/app", "layout");
  const failed = ids.data.length - done;
  return failed
    ? ok({ done, failed }, `${done} updated. ${failed} couldn't change from their current state.`)
    : ok({ done, failed }, `${done} meeting${done === 1 ? "" : "s"} updated`);
}

export async function requestVerification(meetingId: string): Promise<ActionResult> {
  const ctx = await requireAgency();
  const id = z.string().uuid().safeParse(meetingId);
  if (!id.success) return fail("Meeting not found.");
  const supabase = await createClient();
  const { data: m } = await supabase.from("meetings").select("state, client_id").eq("id", id.data).eq("agency_id", ctx.agency.id).maybeSingle();
  if (!m) return fail("Meeting not found.");
  if (m.state !== "held") return fail("Only held meetings can be sent for verification.");
  const { count } = await supabase.from("client_members").select("id", { count: "exact", head: true }).eq("client_id", m.client_id).eq("role", "approver");
  if (!count) return fail("This client has no approvers yet. Invite someone from the client's page first.");
  await sendVerificationRequests([id.data]);
  revalidatePath("/app/meetings");
  return ok(undefined, "Verification request sent");
}

const evidenceSchema = z.object({
  meetingId: z.string().uuid(),
  kind: z.enum(["recording", "transcript", "calendar_event", "attendance", "note", "link", "email"]),
  title: z.string().trim().max(200).optional(),
  url: z
    .url({ protocol: /^https?$/, error: "Enter a full link starting with https://" })
    .optional()
    .or(z.literal("").transform(() => undefined)),
  summary: z.string().trim().max(5000).optional(),
  visibleToClient: z.boolean().default(true),
});

export async function addEvidence(_: unknown, form: FormData): Promise<ActionResult> {
  const ctx = await requireAgency();
  const parsed = evidenceSchema.safeParse({
    meetingId: form.get("meetingId"),
    kind: form.get("kind"),
    title: form.get("title") || undefined,
    url: form.get("url") || undefined,
    summary: form.get("summary") || undefined,
    visibleToClient: form.get("visibleToClient") !== "off",
  });
  if (!parsed.success) return fromZod(parsed.error);
  const d = parsed.data;
  if (!d.url && !d.summary) return fail("Add a link or a note.", { url: ["Add a link or a note."] });

  const supabase = await createClient();
  const { error } = await supabase.from("meeting_evidence").insert({
    meeting_id: d.meetingId,
    agency_id: ctx.agency.id,
    kind: d.kind,
    title: d.title ?? null,
    url: d.url ?? null,
    summary: d.summary ?? null,
    visible_to_client: d.visibleToClient,
    added_by: ctx.user.id,
  });
  if (error) return fail(userMessage(error));
  revalidatePath("/app/meetings");
  return ok(undefined, "Evidence added");
}

const MAX_UPLOAD = 10 * 1024 * 1024;

export async function uploadEvidence(_: unknown, form: FormData): Promise<ActionResult> {
  const ctx = await requireAgency();
  const meetingId = z.string().uuid().safeParse(form.get("meetingId"));
  const file = form.get("file");
  if (!meetingId.success) return fail("Meeting not found.");
  if (!(file instanceof File) || file.size === 0) return fail("Choose a file to upload.");
  if (file.size > MAX_UPLOAD) return fail("Files can be up to 10 MB.");
  const contentType = evidenceContentType(file.name);
  if (!contentType) return fail("Upload a PDF, image, audio or video recording, document, CSV or email file.");

  const supabase = await createClient();
  const { data: m } = await supabase.from("meetings").select("id").eq("id", meetingId.data).eq("agency_id", ctx.agency.id).maybeSingle();
  if (!m) return fail("Meeting not found.");

  const safeName = file.name.replace(/[^\w.\-]+/g, "_").slice(-80);
  const path = `${ctx.agency.id}/${meetingId.data}/${crypto.randomUUID()}-${safeName}`;
  const admin = createAdminClient();
  const { error: upErr } = await admin.storage.from("evidence").upload(path, file, { contentType });
  if (upErr) return fail("Upload failed. Please try again.");

  const { error } = await supabase.from("meeting_evidence").insert({
    meeting_id: meetingId.data,
    agency_id: ctx.agency.id,
    kind: "file",
    title: file.name.slice(0, 200),
    storage_path: path,
    visible_to_client: form.get("visibleToClient") !== "off",
    added_by: ctx.user.id,
  });
  if (error) return fail(userMessage(error));
  revalidatePath("/app/meetings");
  return ok(undefined, "File uploaded");
}

export async function addDisputeComment(disputeId: string, body: string): Promise<ActionResult> {
  const ctx = await requireAgency();
  const parsed = z.object({ disputeId: z.string().uuid(), body: z.string().trim().min(1, { error: "Write a comment." }).max(5000) }).safeParse({ disputeId, body });
  if (!parsed.success) return fromZod(parsed.error);
  const supabase = await createClient();
  const { error } = await supabase.from("dispute_comments").insert({
    dispute_id: parsed.data.disputeId,
    author_id: ctx.user.id,
    author_type: "agency_user",
    body: parsed.data.body,
  });
  if (error) return fail(userMessage(error));
  revalidatePath("/app/meetings");
  return ok(undefined, "Comment posted");
}

const manualSchema = z.object({
  clientId: z.string().uuid({ error: "Choose a client." }),
  leadName: z.string().trim().min(1, { error: "Enter the attendee's name." }).max(120),
  leadEmail: z.email({ error: "Enter a valid email." }).trim().toLowerCase(),
  leadTitle: z.string().trim().max(120).optional(),
  company: z.string().trim().max(120).optional(),
  scheduledFor: z.string().datetime({ offset: true, error: "Choose a date and time." }),
  duration: z.coerce.number().int().min(5).max(600).default(30),
});

export async function createManualMeeting(_: unknown, form: FormData): Promise<ActionResult<{ meetingId: string; duplicateOf?: string }>> {
  const ctx = await requireAgency();
  const parsed = manualSchema.safeParse({
    clientId: form.get("clientId"),
    leadName: form.get("leadName"),
    leadEmail: form.get("leadEmail"),
    leadTitle: form.get("leadTitle") || undefined,
    company: form.get("company") || undefined,
    scheduledFor: form.get("scheduledFor"),
    duration: form.get("duration") || 30,
  });
  if (!parsed.success) return fromZod(parsed.error);
  const d = parsed.data;
  const supabase = await createClient();

  const { data: client } = await supabase.from("clients").select("id").eq("id", d.clientId).eq("agency_id", ctx.agency.id).maybeSingle();
  if (!client) return fail("Client not found.", { clientId: ["Choose a client."] });

  // Upsert lead by email within the agency.
  const { data: existingLead } = await supabase.from("leads").select("id").eq("agency_id", ctx.agency.id).ilike("email", d.leadEmail).maybeSingle();
  let leadId = existingLead?.id;
  if (!leadId) {
    const { data: lead, error } = await supabase
      .from("leads")
      .insert({ agency_id: ctx.agency.id, client_id: d.clientId, email: d.leadEmail, full_name: d.leadName, title: d.leadTitle ?? null, company: d.company ?? null })
      .select("id")
      .single();
    if (error || !lead) return fail(userMessage(error));
    leadId = lead.id;
  }

  // Duplicate check: same lead + client within 14 days.
  const at = new Date(d.scheduledFor).getTime();
  const { data: dup } = await supabase
    .from("meetings")
    .select("id")
    .eq("lead_id", leadId)
    .eq("client_id", d.clientId)
    .gte("scheduled_for", new Date(at - 14 * 86_400_000).toISOString())
    .lte("scheduled_for", new Date(at + 14 * 86_400_000).toISOString())
    .not("state", "in", "(cancelled,rescheduled)")
    .limit(1)
    .maybeSingle();
  if (dup && form.get("allowDuplicate") !== "true") {
    return fail("This person already has a meeting with this client within 14 days. Submit again to create it anyway.", {
      duplicate: [dup.id],
    });
  }

  const { data: meeting, error } = await supabase
    .from("meetings")
    .insert({
      agency_id: ctx.agency.id,
      client_id: d.clientId,
      lead_id: leadId,
      scheduled_for: d.scheduledFor,
      duration_minutes: d.duration,
      title: `Meeting with ${d.leadName}`,
      source: "manual",
      created_by: ctx.user.id,
    })
    .select("id")
    .single();
  if (error || !meeting) return fail(userMessage(error));
  revalidatePath("/app", "layout");
  return ok({ meetingId: meeting.id }, "Meeting added");
}

export async function getEvidenceUrl(evidenceId: string): Promise<ActionResult<{ url: string }>> {
  const ctx = await requireAgency();
  const supabase = await createClient();
  const { data } = await supabase.from("meeting_evidence").select("storage_path, url").eq("id", evidenceId).eq("agency_id", ctx.agency.id).maybeSingle();
  if (!data) return fail("Evidence not found.");
  if (data.url) return ok({ url: data.url });
  if (!data.storage_path) return fail("No file attached.");
  const admin = createAdminClient();
  const { data: signed } = await admin.storage.from("evidence").createSignedUrl(data.storage_path, 300);
  return signed ? ok({ url: signed.signedUrl }) : fail("Couldn't open the file.");
}
