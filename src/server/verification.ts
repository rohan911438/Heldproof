import "server-only";
import { randomToken, sha256Hex } from "@/lib/crypto";
import { sendEmail } from "@/lib/email/send";
import { verificationRequestEmail, type VerificationItem } from "@/lib/email/templates";
import { siteUrl } from "@/lib/site";
import { createAdminClient } from "@/lib/supabase/admin";
import { formatDateTime } from "@/lib/utils";

/**
 * Emails one-click verification links for held meetings to every approver of
 * the meeting's client, batched as one email per approver per client.
 */
export async function sendVerificationRequests(meetingIds: string[], opts: { reminder?: boolean } = {}) {
  if (meetingIds.length === 0) return { sent: 0 };
  const admin = createAdminClient();
  const { data: meetings } = await admin
    .from("meetings")
    .select(
      "id, state, scheduled_for, is_demo, client_id, agency_id, lead:leads(full_name, email, title, company), client:clients(id, name, slug, auto_confirm_days, agency:agencies(name, slug, logo_url, brand_color, timezone)), evidence:meeting_evidence(kind, title, visible_to_client)",
    )
    .in("id", meetingIds)
    .eq("state", "held");
  if (!meetings?.length) return { sent: 0 };

  const byClient = new Map<string, typeof meetings>();
  for (const m of meetings) byClient.set(m.client_id, [...(byClient.get(m.client_id) ?? []), m]);

  let sent = 0;
  for (const [clientId, list] of byClient) {
    const client = list[0]!.client!;
    const agency = client.agency!;
    const { data: approverRows } = await admin
      .from("client_members")
      .select("user_id")
      .eq("client_id", clientId)
      .eq("role", "approver");
    const approverIds = (approverRows ?? []).map((a) => a.user_id);
    const { data: approverProfiles } = approverIds.length
      ? await admin.from("profiles").select("id, email").in("id", approverIds)
      : { data: [] as { id: string; email: string }[] };
    const approvers = (approverProfiles ?? []).map((p) => ({ user_id: p.id, email: p.email }));

    for (const approver of approvers) {
      const email = approver.email;
      if (!email) continue;
      const items: VerificationItem[] = [];
      // One batched insert per approver instead of one round-trip per meeting.
      const tokens = list.map(() => randomToken());
      const hashes = await Promise.all(tokens.map((t) => sha256Hex(t)));
      const { error: tokenError } = await admin
        .from("verification_tokens")
        .insert(list.map((m, i) => ({ token_hash: hashes[i]!, meeting_id: m.id, user_id: approver.user_id })));
      if (tokenError) {
        console.error("[verification] token insert failed", tokenError.message);
        continue;
      }
      for (const [i, m] of list.entries()) {
        const token = tokens[i]!;
        const base = `${siteUrl()}/v/${token}`;
        const ev = (m.evidence ?? []).filter((e) => e.visible_to_client);
        const best = ev.find((e) => e.kind === "recording") ?? ev[0];
        items.push({
          leadName: m.lead?.full_name || m.lead?.email || "Prospect",
          leadTitle: m.lead?.title,
          company: m.lead?.company,
          when: formatDateTime(m.scheduled_for, agency.timezone),
          evidence: best?.title ?? null,
          qualifiedUrl: `${base}?a=qualified`,
          notQualifiedUrl: `${base}?a=not_qualified`,
        });
      }
      const result = await sendEmail({
        to: email,
        template: opts.reminder ? "verification_reminder" : "verification_request",
        kind: "verification",
        agencyId: list[0]!.agency_id,
        isDemo: list.every((m) => m.is_demo),
        email: verificationRequestEmail({
          brand: { name: agency.name, logoUrl: agency.logo_url, color: agency.brand_color },
          clientName: client.name,
          items,
          autoConfirmDays: client.auto_confirm_days,
          portalUrl: `${siteUrl()}/p/${agency.slug}/${client.slug}`,
          reminder: opts.reminder,
        }),
      });
      if (result.status === "sent") sent++;
    }
    const stamp = new Date().toISOString();
    await admin
      .from("meetings")
      .update(opts.reminder ? { last_reminder_at: stamp } : { verification_requested_at: stamp })
      .in(
        "id",
        list.map((m) => m.id),
      );
  }
  return { sent };
}

/** Cron: remind approvers halfway through the auto-confirm window (once). */
export async function sendDueReminders() {
  const admin = createAdminClient();
  const { data } = await admin
    .from("meetings")
    .select("id, held_at, last_reminder_at, client:clients(auto_confirm_days)")
    .eq("state", "held")
    .is("last_reminder_at", null)
    .eq("is_demo", false)
    .limit(500);
  const now = Date.now();
  const due = (data ?? []).filter((m) => {
    if (!m.held_at) return false;
    const half = ((m.client?.auto_confirm_days ?? 3) * 86_400_000) / 2;
    return now - new Date(m.held_at).getTime() > half;
  });
  if (!due.length) return { sent: 0 };
  // Claim before sending (stamp only rows still unstamped) so overlapping runs never remind twice.
  const { data: claimed } = await admin
    .from("meetings")
    .update({ last_reminder_at: new Date().toISOString() })
    .in(
      "id",
      due.map((m) => m.id),
    )
    .is("last_reminder_at", null)
    .select("id");
  if (!claimed?.length) return { sent: 0 };
  return sendVerificationRequests(
    claimed.map((m) => m.id),
    { reminder: true },
  );
}
