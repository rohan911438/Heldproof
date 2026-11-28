import { z } from "zod";
import { NOT_QUALIFIED_REASON_LABELS, type NotQualifiedReason } from "@/lib/ledger/transitions";
import { meetingMetrics, pctChange, type MetricMeeting } from "@/lib/metrics";

/* ─── Week bounds ─────────────────────────────────────────────────────────── */

/** Monday (UTC date) of the week containing `d`. */
export function weekStart(d: Date): string {
  const x = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
  const dow = (x.getUTCDay() + 6) % 7; // Mon = 0
  x.setUTCDate(x.getUTCDate() - dow);
  return x.toISOString().slice(0, 10);
}
export function addDays(isoDate: string, days: number): string {
  const x = new Date(`${isoDate}T00:00:00Z`);
  x.setUTCDate(x.getUTCDate() + days);
  return x.toISOString().slice(0, 10);
}
export function weekLabel(start: string) {
  const fmt = new Intl.DateTimeFormat("en", { month: "short", day: "numeric", timeZone: "UTC" });
  return `${fmt.format(new Date(`${start}T00:00:00Z`))} – ${fmt.format(new Date(`${addDays(start, 6)}T00:00:00Z`))}`;
}

/* ─── Metrics (the AI never computes numbers) ─────────────────────────────── */

export type ReportMetrics = {
  booked: number;
  held: number;
  noShow: number;
  verified: number;
  notQualified: number;
  awaitingClient: number;
  showRate: number | null; // percent, rounded
  qualifiedRate: number | null; // percent, rounded
  prev: { booked: number; held: number; verified: number };
  change: { booked: number | null; held: number | null; verified: number | null }; // percent, rounded
  notQualifiedReasons: { reason: string; count: number }[];
  topCampaigns: { name: string; positiveReplies: number; meetings: number }[];
  upcomingNextWeek: number;
};

const round = (n: number | null) => (n == null ? null : Math.round(n));

export function buildReportMetrics(input: {
  current: MetricMeeting[];
  previous: MetricMeeting[];
  upcomingNextWeek: number;
  campaigns: { id: string; name: string; positiveReplies: number }[];
  now?: Date;
}): ReportMetrics {
  const cur = meetingMetrics(input.current, input.now);
  const prev = meetingMetrics(input.previous, input.now);
  const perCampaign = new Map<string, number>();
  for (const m of input.current)
    if (m.campaign_id && m.state !== "rescheduled")
      perCampaign.set(m.campaign_id, (perCampaign.get(m.campaign_id) ?? 0) + 1);
  return {
    booked: cur.booked,
    held: cur.held,
    noShow: cur.noShow,
    verified: cur.verified,
    notQualified: cur.notQualified,
    awaitingClient: cur.awaitingClient,
    showRate: round(cur.showRate == null ? null : cur.showRate * 100),
    qualifiedRate: round(cur.qualifiedRate == null ? null : cur.qualifiedRate * 100),
    prev: { booked: prev.booked, held: prev.held, verified: prev.verified },
    change: {
      booked: round(pctChange(cur.booked, prev.booked)),
      held: round(pctChange(cur.held, prev.held)),
      verified: round(pctChange(cur.verified, prev.verified)),
    },
    notQualifiedReasons: Object.entries(cur.notQualifiedReasons)
      .map(([reason, count]) => ({
        reason: NOT_QUALIFIED_REASON_LABELS[reason as NotQualifiedReason] ?? reason,
        count,
      }))
      .sort((a, b) => b.count - a.count),
    topCampaigns: input.campaigns
      .map((c) => ({
        name: c.name,
        positiveReplies: c.positiveReplies,
        meetings: perCampaign.get(c.id) ?? 0,
      }))
      .filter((c) => c.meetings > 0 || c.positiveReplies > 0)
      .sort((a, b) => b.meetings - a.meetings || b.positiveReplies - a.positiveReplies)
      .slice(0, 3),
    upcomingNextWeek: input.upcomingNextWeek,
  };
}

/* ─── Draft schema ────────────────────────────────────────────────────────── */

export const reportDraftSchema = z.object({
  headline: z.string().min(5).max(120),
  summary: z.string().min(20).max(700),
  wins: z.array(z.string().min(3).max(300)).max(5),
  issues: z.array(z.string().min(3).max(300)).max(5),
  next_week_plan: z.array(z.string().min(3).max(300)).min(1).max(5),
  tone: z.enum(["positive", "neutral", "concerned"]),
});
export type ReportDraft = z.infer<typeof reportDraftSchema>;

/* ─── Hallucination guard ─────────────────────────────────────────────────── */

/** Every number the metrics legitimately contain (including absolute values of changes). */
export function allowedNumbers(m: ReportMetrics): Set<number> {
  const out = new Set<number>([0, 1, 2, 3, 4, 5, 6, 7, 100]); // small counts ("two", "3 steps") and "100%" are fine as prose
  const add = (n: number | null | undefined) => {
    if (n == null || !Number.isFinite(n)) return;
    out.add(Math.abs(n));
  };
  [
    m.booked,
    m.held,
    m.noShow,
    m.verified,
    m.notQualified,
    m.awaitingClient,
    m.showRate,
    m.qualifiedRate,
    m.upcomingNextWeek,
  ].forEach(add);
  [
    m.prev.booked,
    m.prev.held,
    m.prev.verified,
    m.change.booked,
    m.change.held,
    m.change.verified,
  ].forEach(add);
  [m.held - m.prev.held, m.booked - m.prev.booked, m.verified - m.prev.verified].forEach(add);
  m.notQualifiedReasons.forEach((r) => add(r.count));
  m.topCampaigns.forEach((c) => {
    add(c.positiveReplies);
    add(c.meetings);
  });
  return out;
}

/** Numbers in `text` that don't come from the metrics. Ignores years and dates like "Nov 24". */
export function unknownNumbers(text: string, m: ReportMetrics): number[] {
  const allowed = allowedNumbers(m);
  const bad: number[] = [];
  const cleaned = text
    .replace(/\b(19|20)\d{2}\b/g, " ") // years
    .replace(/\b(jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\.?\s+\d{1,2}\b/gi, " ") // dates
    .replace(/\bq[1-4]\b/gi, " "); // quarters
  for (const match of cleaned.matchAll(/\d+(?:[.,]\d+)?/g)) {
    const n = Number(match[0].replace(",", ""));
    if (!allowed.has(n) && !allowed.has(Math.round(n))) bad.push(n);
  }
  return [...new Set(bad)];
}

/* ─── Rendering ───────────────────────────────────────────────────────────── */

export function draftToMarkdown(d: ReportDraft): string {
  const list = (title: string, items: string[]) =>
    items.length ? `\n\n**${title}**\n${items.map((i) => `- ${i}`).join("\n")}` : "";
  return `${d.summary}${list("What went well", d.wins)}${list("What we're watching", d.issues)}${list("Plan for next week", d.next_week_plan)}`;
}

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

/** Deterministic report used when the AI is unavailable or keeps failing. */
export function templateDraft(clientName: string, m: ReportMetrics): ReportDraft {
  const heldDelta = m.held - m.prev.held;
  const tone: ReportDraft["tone"] =
    m.held === 0 && m.booked === 0 ? "concerned" : heldDelta >= 0 ? "positive" : "neutral";
  const wins: string[] = [];
  const issues: string[] = [];
  if (m.verified > 0)
    wins.push(`${plural(m.verified, "meeting")} confirmed as qualified by your team.`);
  if (m.showRate != null && m.showRate >= 80) wins.push(`Show rate of ${m.showRate}% this week.`);
  if (m.topCampaigns[0]) wins.push(`"${m.topCampaigns[0].name}" was the strongest campaign.`);
  if (m.noShow > 0) issues.push(`${plural(m.noShow, "no-show")} this week.`);
  if (m.notQualifiedReasons[0])
    issues.push(
      `Most common "not a fit" reason: ${m.notQualifiedReasons[0].reason.toLowerCase()}.`,
    );
  if (m.awaitingClient > 0)
    issues.push(`${plural(m.awaitingClient, "meeting")} still waiting for your review.`);
  return {
    headline:
      m.held > 0
        ? `${plural(m.held, "meeting")} held this week`
        : m.booked > 0
          ? `${plural(m.booked, "meeting")} booked this week`
          : "A quiet week",
    summary:
      `This week we booked ${plural(m.booked, "meeting")} for ${clientName} and ${m.held === 1 ? "1 was" : `${m.held} were`} held` +
      (m.prev.held !== m.held
        ? `, compared with ${m.prev.held} the week before.`
        : ", the same as the week before.") +
      (m.upcomingNextWeek > 0
        ? ` ${m.upcomingNextWeek === 1 ? "1 meeting is" : `${m.upcomingNextWeek} meetings are`} already booked for next week.`
        : ""),
    wins,
    issues,
    next_week_plan: [
      m.awaitingClient > 0
        ? "Please review the meetings waiting for you in the portal."
        : "Keep the strongest campaigns running and refresh the weakest one.",
    ],
    tone,
  };
}

/* ─── Prompt facts ────────────────────────────────────────────────────────── */

const change = (v: number | null) =>
  v == null
    ? "no comparison (nothing last week)"
    : v === 0
      ? "unchanged"
      : v > 0
        ? `up ${v}%`
        : `down ${Math.abs(v)}%`;

/** Plain-English facts for the model, so it never sees (or repeats) field names. */
export function metricsForPrompt(m: ReportMetrics): string {
  const lines = [
    `Meetings booked this week: ${m.booked} (last week ${m.prev.booked}, ${change(m.change.booked)})`,
    `Meetings held: ${m.held} (last week ${m.prev.held}, ${change(m.change.held)})`,
    `No-shows: ${m.noShow}`,
    m.showRate == null ? "Show rate: not enough meetings yet" : `Show rate: ${m.showRate}%`,
    `Confirmed qualified by the client: ${m.verified} (last week ${m.prev.verified}, ${change(m.change.verified)})`,
    `Marked not a fit by the client: ${m.notQualified}`,
    m.qualifiedRate == null
      ? "Qualified rate: no reviews yet"
      : `Qualified rate (of reviewed meetings): ${m.qualifiedRate}%`,
    `Held meetings still waiting for the client's review: ${m.awaitingClient}`,
    `Meetings already booked for next week: ${m.upcomingNextWeek}`,
  ];
  if (m.notQualifiedReasons.length)
    lines.push(
      `Not-a-fit reasons: ${m.notQualifiedReasons.map((r) => `${r.reason} (${r.count})`).join(", ")}`,
    );
  if (m.topCampaigns.length)
    lines.push(
      `Campaigns: ${m.topCampaigns.map((c) => `"${c.name}" — ${c.meetings} meeting${c.meetings === 1 ? "" : "s"}, ${c.positiveReplies} positive repl${c.positiveReplies === 1 ? "y" : "ies"}`).join("; ")}`,
    );
  return lines.map((l) => `- ${l}`).join("\n");
}

/** Code-style identifiers (camelCase / snake_case) that should never appear in client-facing prose. */
export function leakedIdentifiers(text: string): string[] {
  return [...new Set(text.match(/\b(?:[a-z]+[A-Z][A-Za-z]*|[a-z]+_[a-z_]+)\b/g) ?? [])];
}
