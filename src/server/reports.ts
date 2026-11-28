import "server-only";
import { AI_MODEL, AIUnavailableError, generateStructured } from "@/lib/ai";
import { sendEmail } from "@/lib/email/send";
import { esc, weeklyReportEmail } from "@/lib/email/templates";
import type { MetricMeeting } from "@/lib/metrics";
import {
  addDays,
  buildReportMetrics,
  draftToMarkdown,
  reportDraftSchema,
  templateDraft,
  unknownNumbers,
  metricsForPrompt,
  leakedIdentifiers,
  weekLabel,
  type ReportDraft,
  type ReportMetrics,
} from "@/lib/reports/core";
import { siteUrl } from "@/lib/site";
import { createAdminClient } from "@/lib/supabase/admin";

export type ReportSettings = {
  tone: "warm" | "direct" | "formal";
  signature: string;
  autoSend: boolean;
};
export function reportSettings(settings: unknown): ReportSettings {
  const r = ((settings as { reports?: Partial<ReportSettings> } | null)?.reports ??
    {}) as Partial<ReportSettings>;
  return { tone: r.tone ?? "warm", signature: r.signature ?? "", autoSend: r.autoSend ?? false };
}

const SYSTEM = `You write short weekly updates from an outbound lead-generation agency to its client.
Rules:
- Be honest, specific and calm. No hype, no exclamation marks, no emojis.
- Use ONLY numbers that appear in the FACTS list, written exactly as given. Never compute new numbers, never estimate pipeline or revenue, never invent meetings, people or companies.
- Always write percentages with a % sign, and describe changes in words ("down 20%", never "-20").
- Never use technical labels or field names; write everything in normal sentences.
- If a fact is zero or missing, either leave it out or say it plainly; do not dwell on it.
- If results were weak, say so plainly and focus the plan on what changes next week.
- Plain English a busy founder can read in 30 seconds. 150–250 words in total across all fields.
- Write as the agency ("we"), addressing the client ("you").
Return JSON: {"headline": string, "summary": string (2–3 sentences), "wins": string[], "issues": string[], "next_week_plan": string[] (1–3 items), "tone": "positive"|"neutral"|"concerned"}.`;

type Loaded = { metrics: ReportMetrics; clientName: string; agencyName: string; isDemo: boolean };

async function loadMetrics(clientId: string, periodStart: string): Promise<Loaded> {
  const admin = createAdminClient();
  const start = `${periodStart}T00:00:00Z`;
  const end = `${addDays(periodStart, 7)}T00:00:00Z`;
  const prevStart = `${addDays(periodStart, -7)}T00:00:00Z`;
  const nextEnd = `${addDays(periodStart, 14)}T00:00:00Z`;
  const cols =
    "state, billing_status, scheduled_for, amount_cents, not_qualified_reason, campaign_id";
  const [{ data: client }, cur, prev, upcoming, campaigns, replies] = await Promise.all([
    admin
      .from("clients")
      .select("name, is_demo, agency:agencies(name)")
      .eq("id", clientId)
      .single(),
    admin
      .from("meetings")
      .select(cols)
      .eq("client_id", clientId)
      .gte("scheduled_for", start)
      .lt("scheduled_for", end),
    admin
      .from("meetings")
      .select(cols)
      .eq("client_id", clientId)
      .gte("scheduled_for", prevStart)
      .lt("scheduled_for", start),
    admin
      .from("meetings")
      .select("id", { count: "exact", head: true })
      .eq("client_id", clientId)
      .eq("state", "booked")
      .gte("scheduled_for", end)
      .lt("scheduled_for", nextEnd),
    admin.from("campaigns").select("id, name").eq("client_id", clientId),
    admin
      .from("events")
      .select("campaign_id")
      .eq("client_id", clientId)
      .eq("type", "positive_reply")
      .gte("occurred_at", start)
      .lt("occurred_at", end)
      .limit(5000),
  ]);
  if (!client) throw new Error("Client not found");
  const replyCount = new Map<string, number>();
  for (const r of replies.data ?? [])
    if (r.campaign_id) replyCount.set(r.campaign_id, (replyCount.get(r.campaign_id) ?? 0) + 1);
  const metrics = buildReportMetrics({
    current: (cur.data ?? []) as MetricMeeting[],
    previous: (prev.data ?? []) as MetricMeeting[],
    upcomingNextWeek: upcoming.count ?? 0,
    campaigns: (campaigns.data ?? []).map((c) => ({
      id: c.id,
      name: c.name,
      positiveReplies: replyCount.get(c.id) ?? 0,
    })),
    now: new Date(Math.min(Date.now(), new Date(end).getTime() - 1)),
  });
  return {
    metrics,
    clientName: client.name,
    agencyName: (client.agency as { name: string } | null)?.name ?? "",
    isDemo: client.is_demo,
  };
}

/** Creates or refreshes the draft for one client and week. Never throws for AI problems. */
export async function generateReport(
  agencyId: string,
  clientId: string,
  periodStart: string,
  opts: { force?: boolean } = {},
) {
  const admin = createAdminClient();
  const { data: existing } = await admin
    .from("reports")
    .select("id, status")
    .eq("client_id", clientId)
    .eq("period_start", periodStart)
    .maybeSingle();
  if (existing && existing.status !== "draft")
    return { id: existing.id, skipped: "already approved or sent" as const };
  if (existing && !opts.force) return { id: existing.id, skipped: "exists" as const };

  const { data: agency } = await admin
    .from("agencies")
    .select("settings")
    .eq("id", agencyId)
    .single();
  const settings = reportSettings(agency?.settings);
  const { metrics, clientName, agencyName, isDemo } = await loadMetrics(clientId, periodStart);

  let draft: ReportDraft;
  let model: string | null = AI_MODEL;
  let reviewReason: string | null = null;
  try {
    const out = await generateStructured({
      system: SYSTEM,
      prompt: `Agency: ${agencyName}\nClient: ${clientName}\nWeek: ${weekLabel(periodStart)}\nPreferred tone: ${settings.tone}\n\nFACTS:\n${metricsForPrompt(metrics)}`,
      schema: reportDraftSchema,
    });
    draft = out.data;
    model = out.model;
    const prose = [
      draft.headline,
      draft.summary,
      ...draft.wins,
      ...draft.issues,
      ...draft.next_week_plan,
    ].join(" ");
    const bad = unknownNumbers(prose, metrics);
    const leaked = leakedIdentifiers(prose);
    if (bad.length)
      reviewReason = `Contains numbers not in the metrics: ${bad.slice(0, 5).join(", ")}`;
    else if (leaked.length)
      reviewReason = `Contains technical labels: ${leaked.slice(0, 3).join(", ")}`;
  } catch (e) {
    draft = templateDraft(clientName, metrics);
    model = null;
    reviewReason =
      e instanceof AIUnavailableError
        ? "AI unavailable, template report used"
        : "Couldn't generate with AI, template report used";
    console.warn("[reports] AI fallback:", e instanceof Error ? e.message : e);
  }

  const markdown = draftToMarkdown(draft) + (settings.signature ? `\n\n${settings.signature}` : "");
  const row = {
    agency_id: agencyId,
    client_id: clientId,
    period_start: periodStart,
    period_end: addDays(periodStart, 6),
    status: "draft" as const,
    metrics,
    ai_draft: draft,
    final_markdown: `# ${draft.headline}\n\n${markdown}`,
    needs_review: reviewReason != null,
    review_reason: reviewReason,
    ai_model: model,
    is_demo: isDemo,
  };
  const { data, error } = await admin
    .from("reports")
    .upsert(row, { onConflict: "client_id,period_start" })
    .select("id")
    .single();
  if (error) throw error;
  return { id: data.id, needsReview: row.needs_review, ai: model != null };
}

/** Drafts for every active client in a week. One failure never stops the batch; calls are spaced for free-tier limits. */
export async function generateWeek(
  agencyId: string,
  periodStart: string,
  opts: { force?: boolean; spacingMs?: number } = {},
) {
  const admin = createAdminClient();
  const { data: clients } = await admin
    .from("clients")
    .select("id")
    .eq("agency_id", agencyId)
    .eq("status", "active");
  const results = { created: 0, skipped: 0, failed: 0, template: 0 };
  for (const [i, c] of (clients ?? []).entries()) {
    try {
      const r = await generateReport(agencyId, c.id, periodStart, opts);
      if ("skipped" in r) results.skipped++;
      else {
        results.created++;
        if (!r.ai) results.template++;
      }
    } catch (e) {
      results.failed++;
      console.error("[reports] client failed", c.id, e instanceof Error ? e.message : e);
    }
    if (i < (clients?.length ?? 0) - 1)
      await new Promise((r) => setTimeout(r, opts.spacingMs ?? 4500));
  }
  return results;
}

/* ─── Sending ─────────────────────────────────────────────────────────────── */

function mdToHtml(md: string) {
  const lines = md.replace(/^# .*\n+/, "").split("\n");
  let html = "";
  let inList = false;
  for (const raw of lines) {
    const line = raw.trimEnd();
    const inline = (s: string) => esc(s).replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>");
    if (line.startsWith("- ")) {
      if (!inList) html += '<ul style="padding-left:18px;margin:6px 0 12px">';
      inList = true;
      html += `<li style="margin:3px 0">${inline(line.slice(2))}</li>`;
      continue;
    }
    if (inList) {
      html += "</ul>";
      inList = false;
    }
    if (line) html += `<p style="margin:0 0 10px">${inline(line)}</p>`;
  }
  return inList ? `${html}</ul>` : html;
}

export function headlineOf(md: string | null) {
  return md?.match(/^# (.+)$/m)?.[1]?.trim() ?? "Weekly update";
}

/** Emails the report to the client's portal users and publishes it to the portal. */
export async function deliverReport(reportId: string) {
  const admin = createAdminClient();
  const { data: r } = await admin
    .from("reports")
    .select(
      "id, status, final_markdown, metrics, period_start, client_id, agency_id, is_demo, client:clients(name, slug), agency:agencies(name, slug, logo_url, brand_color)",
    )
    .eq("id", reportId)
    .single();
  if (!r) throw new Error("Report not found");
  if (r.status === "sent") return { sent: 0, alreadySent: true };
  const client = r.client as { name: string; slug: string };
  const agency = r.agency as {
    name: string;
    slug: string;
    logo_url: string | null;
    brand_color: string;
  };
  const m = r.metrics as ReportMetrics;

  const { data: members } = await admin
    .from("client_members")
    .select("user_id")
    .eq("client_id", r.client_id);
  const ids = (members ?? []).map((x) => x.user_id);
  const { data: people } = ids.length
    ? await admin.from("profiles").select("email").in("id", ids)
    : { data: [] };

  const md = r.final_markdown ?? "";
  const portalUrl = `${siteUrl()}/p/${agency.slug}/${client.slug}/reports`;
  let sent = 0;
  for (const p of people ?? []) {
    if (!p.email) continue;
    const res = await sendEmail({
      to: p.email,
      template: "weekly_report",
      kind: "report",
      agencyId: r.agency_id,
      isDemo: r.is_demo,
      email: weeklyReportEmail({
        brand: { name: agency.name, logoUrl: agency.logo_url, color: agency.brand_color },
        clientName: client.name,
        periodLabel: weekLabel(r.period_start),
        headline: headlineOf(md),
        stats: [
          { label: "Booked", value: String(m.booked) },
          { label: "Held", value: String(m.held) },
          { label: "Qualified", value: String(m.verified) },
        ],
        bodyHtml: mdToHtml(md),
        bodyText: md.replace(/^# .*\n+/, "").replace(/\*\*/g, ""),
        portalUrl,
      }),
    });
    if (res.status === "sent" || res.status === "queued") sent++;
  }
  await admin
    .from("reports")
    .update({ status: "sent", sent_at: new Date().toISOString() })
    .eq("id", r.id);
  return { sent, alreadySent: false };
}
