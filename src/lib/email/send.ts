import "server-only";
import { z } from "zod";
import { getServerEnv } from "@/lib/env";
import { createAdminClient } from "@/lib/supabase/admin";
import type { Email } from "./templates";

/** Lower number = more important. Over the daily cap, lower-priority mail is queued. */
export const EMAIL_PRIORITY = { auth: 1, verification: 2, invite: 3, dispute: 3, report: 4, alert: 4, digest: 6, lifecycle: 7 } as const;
export type EmailKind = keyof typeof EMAIL_PRIORITY;

const sendSchema = z.object({
  to: z.email(),
  template: z.string().min(1),
  kind: z.enum(Object.keys(EMAIL_PRIORITY) as [EmailKind, ...EmailKind[]]),
  agencyId: z.string().uuid().nullable().optional(),
  replyTo: z.email().optional(),
  isDemo: z.boolean().optional(),
  /** Non-transactional mail: adds RFC 8058 one-click List-Unsubscribe headers. */
  unsubscribeUrl: z.url().optional(),
});

export type SendInput = z.input<typeof sendSchema> & { email: Email };
export type SendResult = { status: "sent" | "queued" | "skipped" | "failed"; id?: string; error?: string };

/** Pure: decides whether an email may be sent now given today's count. */
export function capDecision(sentToday: number, dailyLimit: number, priority: number): "send" | "queue" {
  if (sentToday < dailyLimit * 0.8) return "send";
  // Over 80%: only critical mail (auth, verification, invites) goes out; the rest waits.
  if (sentToday < dailyLimit && priority <= EMAIL_PRIORITY.invite) return "send";
  return "queue";
}

/** The page link (/unsubscribe/:token) has a POST twin under /api for mail clients' one-click unsubscribe. */
function oneClickUrl(pageUrl: string) {
  const u = new URL(pageUrl);
  u.pathname = u.pathname.replace(/^\/unsubscribe\//, "/api/unsubscribe/");
  return u.toString();
}

/** Pure: true exactly when this send takes the 24h count to 80% of the cap, so the alert fires once per window. */
export function crossesAlertThreshold(sentBefore: number, dailyLimit: number): boolean {
  return sentBefore + 1 === Math.ceil(dailyLimit * 0.8);
}

async function alertAdmins(env: ReturnType<typeof getServerEnv>, sentBefore: number) {
  const admins = env.ADMIN_EMAILS.split(",").map((e) => e.trim()).filter(Boolean);
  const n = sentBefore + 1;
  for (const to of admins) {
    await sendEmail({
      to,
      template: "cap_alert",
      kind: "alert",
      email: {
        subject: `Heldproof email at 80% of the daily cap (${n}/${env.EMAIL_DAILY_LIMIT})`,
        html: `<p>Heldproof has sent ${n} of ${env.EMAIL_DAILY_LIMIT} emails in the last 24 hours. Non-critical mail is now queued until the window clears. Consider upgrading the Resend plan.</p>`,
        text: `Heldproof has sent ${n} of ${env.EMAIL_DAILY_LIMIT} emails in the last 24 hours. Non-critical mail is now queued until the window clears.`,
      },
    });
  }
}

async function postToResend(apiKey: string, payload: Record<string, unknown>) {
  for (let attempt = 0; attempt < 3; attempt++) {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (res.ok) return { ok: true as const, id: ((await res.json()) as { id?: string }).id };
    if (res.status < 500 && res.status !== 429) {
      return { ok: false as const, error: `Resend ${res.status}: ${(await res.text()).slice(0, 300)}` };
    }
    await new Promise((r) => setTimeout(r, 400 * 2 ** attempt));
  }
  return { ok: false as const, error: "Resend unavailable after 3 attempts" };
}

/**
 * Sends one email via Resend, respecting the free-tier daily cap and logging
 * every attempt (without the body). Never throws.
 */
export async function sendEmail(input: SendInput): Promise<SendResult> {
  const parsed = sendSchema.safeParse(input);
  if (!parsed.success) return { status: "failed", error: "Invalid email input" };
  const { to, template, kind, agencyId, replyTo, isDemo, unsubscribeUrl } = parsed.data;
  const env = getServerEnv();
  const admin = createAdminClient();
  const priority = EMAIL_PRIORITY[kind];

  const log = async (status: SendResult["status"], extra: { provider_id?: string; error?: string; payload?: unknown } = {}) => {
    await admin.from("email_log").insert({
      agency_id: agencyId ?? null,
      to_email: to,
      template,
      priority,
      status,
      provider_id: extra.provider_id ?? null,
      error: extra.error ?? null,
      payload: (extra.payload as never) ?? null,
      sent_at: status === "sent" ? new Date().toISOString() : null,
    });
  };

  // Demo data must never email fake addresses.
  if (isDemo || to.endsWith(".example") || to.endsWith("@example.com")) {
    await log("skipped", { error: "demo recipient" });
    return { status: "skipped" };
  }

  if (!env.RESEND_API_KEY) {
    console.info(`[email] RESEND_API_KEY not set; would send "${input.email.subject}" to ${to}`);
    await log("skipped", { error: "RESEND_API_KEY not configured" });
    return { status: "skipped" };
  }

  const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
  const { count } = await admin
    .from("email_log")
    .select("id", { count: "exact", head: true })
    .eq("status", "sent")
    .gte("sent_at", since);

  const message = {
    from: env.EMAIL_FROM,
    to: [to],
    subject: input.email.subject,
    html: input.email.html,
    text: input.email.text,
    ...(replyTo ? { reply_to: replyTo } : {}),
    ...(unsubscribeUrl
      ? { headers: { "List-Unsubscribe": `<${oneClickUrl(unsubscribeUrl)}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" } }
      : {}),
  };

  if (capDecision(count ?? 0, env.EMAIL_DAILY_LIMIT, priority) === "queue") {
    await log("queued", { payload: message });
    return { status: "queued" };
  }

  const result = await postToResend(env.RESEND_API_KEY, message);
  if (result.ok) {
    await log("sent", { provider_id: result.id });
    if (kind !== "alert" && crossesAlertThreshold(count ?? 0, env.EMAIL_DAILY_LIMIT)) await alertAdmins(env, count ?? 0);
    return { status: "sent", id: result.id };
  }
  await log("failed", { error: result.error });
  return { status: "failed", error: result.error };
}

/** Sends queued emails (cron). Highest priority first, within today's cap. */
export async function flushEmailQueue(max = 50): Promise<number> {
  const env = getServerEnv();
  if (!env.RESEND_API_KEY) return 0;
  const admin = createAdminClient();
  const { data: queued } = await admin
    .from("email_log")
    .select("id, priority, payload")
    .eq("status", "queued")
    .order("priority")
    .order("created_at")
    .limit(max);
  let sent = 0;
  for (const row of queued ?? []) {
    const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
    const { count } = await admin.from("email_log").select("id", { count: "exact", head: true }).eq("status", "sent").gte("sent_at", since);
    if ((count ?? 0) >= env.EMAIL_DAILY_LIMIT) break;
    // Claim the row atomically so a concurrent run (overlapping cron, retry) can't send it twice.
    const { data: claimed } = await admin.from("email_log").update({ status: "sending" }).eq("id", row.id).eq("status", "queued").select("id");
    if (!claimed?.length) continue;
    const result = await postToResend(env.RESEND_API_KEY, row.payload as Record<string, unknown>);
    await admin
      .from("email_log")
      .update(
        result.ok
          ? { status: "sent", provider_id: result.id ?? null, sent_at: new Date().toISOString(), payload: null }
          : { status: "failed", error: result.error, payload: null },
      )
      .eq("id", row.id);
    if (result.ok) sent++;
  }
  return sent;
}
