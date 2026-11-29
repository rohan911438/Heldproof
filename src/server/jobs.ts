import "server-only";
import { reportWeekDue } from "@/lib/jobs/schedule";
import { flushEmailQueue } from "@/lib/email/send";
import { createAdminClient } from "@/lib/supabase/admin";
import { syncAll } from "@/server/integrations";
import { runLifecycle } from "@/server/lifecycle";
import { deliverReport, generateReport, reportSettings } from "@/server/reports";
import { sendDueReminders } from "@/server/verification";

/**
 * Scheduled jobs. Every job is idempotent and guarded by a lease (claim_job), so it is safe to
 * trigger from several schedulers at once (Vercel cron, GitHub Actions, the Docker scheduler).
 *
 *   sync    every 15 min  integration polling (webhooks are the primary path)
 *   hourly  every hour    auto-confirm, verification reminders, Friday report drafts (+ sync)
 *   daily   once a day    email queue flush, retention cleanup, keep-alive
 */
export const JOB_NAMES = ["sync", "hourly", "daily"] as const;
export type JobName = (typeof JOB_NAMES)[number];

type Admin = ReturnType<typeof createAdminClient>;
type Deadline = () => boolean;

/** Leave headroom under the platform's function limit (maxDuration = 300). */
const BUDGET_MS = 240_000;

async function syncJob(admin: Admin, timeUp: Deadline) {
  void admin;
  if (timeUp()) return { skipped: "time budget" };
  const results = await syncAll({ spacingMs: 1500, limit: 40 });
  return { total: results.length, failed: results.filter((r) => !r.ok).length };
}

async function weeklyReports(admin: Admin, timeUp: Deadline) {
  const { data: agencies } = await admin.from("agencies").select("id, timezone, settings").limit(1000);
  const now = new Date();
  const out = { agencies: 0, created: 0, skipped: 0, failed: 0, autoSent: 0, deferred: false };
  for (const a of agencies ?? []) {
    const week = reportWeekDue(now, a.timezone);
    if (!week) continue;
    out.agencies++;
    const { data: clients } = await admin.from("clients").select("id").eq("agency_id", a.id).eq("status", "active").eq("is_demo", false);
    const autoSend = reportSettings(a.settings).autoSend;
    for (const c of clients ?? []) {
      // Existing drafts are skipped quickly; the remainder are picked up next hour (Fri–Sun window).
      if (timeUp()) {
        out.deferred = true;
        return out;
      }
      try {
        const r = await generateReport(a.id, c.id, week);
        if ("skipped" in r) {
          out.skipped++;
          continue;
        }
        out.created++;
        if (autoSend && !r.needsReview) {
          // Claim draft → approved atomically so a concurrent run can't send it twice.
          const { data: claimed } = await admin
            .from("reports")
            .update({ status: "approved", approved_at: new Date().toISOString() })
            .eq("id", r.id)
            .eq("status", "draft")
            .eq("needs_review", false)
            .select("id");
          if (claimed?.length) {
            await deliverReport(r.id);
            out.autoSent++;
          }
        }
        await new Promise((res) => setTimeout(res, 1500)); // free-tier AI rate limits
      } catch (e) {
        out.failed++;
        console.error("[jobs] report failed", c.id, e instanceof Error ? e.message : e);
      }
    }
  }
  return out;
}

async function hourlyJob(admin: Admin, timeUp: Deadline) {
  const { data: autoConfirmed, error } = await admin.rpc("auto_confirm_meetings");
  if (error) throw new Error(`auto_confirm_meetings: ${error.message}`);
  const reminders = await sendDueReminders();
  const reports = await weeklyReports(admin, timeUp);
  const lifecycle = await runLifecycle(timeUp);
  // Platforms that can't run a 15-minute schedule (Vercel Hobby, GitHub Actions budget) sync hourly instead.
  const sync = await runJob("sync").catch((e: unknown) => ({ ok: false, error: e instanceof Error ? e.message : String(e) }));
  return { autoConfirmed, reminders: reminders.sent, reports, lifecycle, sync };
}

async function dailyJob(admin: Admin) {
  const emailsFlushed = await flushEmailQueue(200);
  const day = 86_400_000;
  const iso = (ms: number) => new Date(Date.now() - ms).toISOString();
  // Retention: expired tokens (30d after expiry), raw webhook payloads (30d), job history (90d).
  // Rate-limit windows are at most an hour; older rows are dead weight. Ignore errors (table may not exist yet).
  await admin.from("rate_limits").delete().lt("window_start", iso(day));
  const [tokens, deliveries, runs] = await Promise.all([
    admin.from("verification_tokens").delete({ count: "exact" }).lt("expires_at", iso(30 * day)),
    admin.from("webhook_deliveries").delete({ count: "exact" }).lt("received_at", iso(30 * day)),
    admin.from("job_runs").delete({ count: "exact" }).lt("started_at", iso(90 * day)),
  ]);
  // Rows stuck in 'sending' (process died mid-send) are failed, never resent blindly.
  await admin.from("email_log").update({ status: "failed", error: "interrupted while sending" }).eq("status", "sending").lt("created_at", iso(day));
  return { emailsFlushed, deleted: { tokens: tokens.count ?? 0, deliveries: deliveries.count ?? 0, jobRuns: runs.count ?? 0 } };
}

/** Runs a job under its lease and records it in job_runs. Returns `{ skipped }` when another run holds the lease. */
export async function runJob(name: JobName): Promise<{ ok: boolean; skipped?: string; details?: unknown }> {
  const admin = createAdminClient();
  const holder = crypto.randomUUID();
  const { data: claimed, error: claimError } = await admin.rpc("claim_job", { p_job: name, p_holder: holder, p_seconds: 600 });
  if (claimError) throw new Error(`claim_job: ${claimError.message}`);
  if (!claimed) return { ok: true, skipped: "already running" };

  const started = Date.now();
  const timeUp: Deadline = () => Date.now() - started > BUDGET_MS;
  const { data: run } = await admin.from("job_runs").insert({ job: name }).select("id").single();
  try {
    const details = name === "sync" ? await syncJob(admin, timeUp) : name === "hourly" ? await hourlyJob(admin, timeUp) : await dailyJob(admin);
    if (run) await admin.from("job_runs").update({ status: "ok", finished_at: new Date().toISOString(), details: details as never }).eq("id", run.id);
    return { ok: true, details };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error(`[jobs] ${name} failed`, message);
    if (run) await admin.from("job_runs").update({ status: "failed", finished_at: new Date().toISOString(), details: { error: message } }).eq("id", run.id);
    return { ok: false, details: { error: message } };
  } finally {
    await admin.rpc("release_job", { p_job: name, p_holder: holder });
  }
}
