import { describe, expect, it } from "vitest";
import type { MetricMeeting } from "@/lib/metrics";
import {
  addDays,
  buildReportMetrics,
  draftToMarkdown,
  leakedIdentifiers,
  metricsForPrompt,
  reportDraftSchema,
  templateDraft,
  unknownNumbers,
  weekStart,
} from "@/lib/reports/core";

const now = new Date("2026-11-27T12:00:00Z"); // Friday
const mk = (
  state: MetricMeeting["state"],
  day: string,
  extra: Partial<MetricMeeting> = {},
): MetricMeeting => ({
  state,
  billing_status: "pending",
  scheduled_for: `${day}T10:00:00Z`,
  amount_cents: null,
  ...extra,
});

const current = [
  mk("client_verified", "2026-11-23", { campaign_id: "c1" }),
  mk("client_verified", "2026-11-24", { campaign_id: "c1" }),
  mk("held", "2026-11-25", { campaign_id: "c2" }),
  mk("no_show", "2026-11-25"),
  mk("not_qualified", "2026-11-26", { not_qualified_reason: "no_budget", campaign_id: "c2" }),
];
const previous = [mk("client_verified", "2026-11-17"), mk("held", "2026-11-18")];
const metrics = buildReportMetrics({
  current,
  previous,
  upcomingNextWeek: 3,
  campaigns: [
    { id: "c1", name: "VP Sales US", positiveReplies: 14 },
    { id: "c2", name: "Ops EU", positiveReplies: 9 },
  ],
  now,
});

describe("week helpers", () => {
  it("finds the Monday of a week", () => {
    expect(weekStart(now)).toBe("2026-11-23");
    expect(weekStart(new Date("2026-11-23T00:00:00Z"))).toBe("2026-11-23");
    expect(weekStart(new Date("2026-11-29T23:00:00Z"))).toBe("2026-11-23");
    expect(addDays("2026-11-23", 6)).toBe("2026-11-29");
  });
});

describe("buildReportMetrics", () => {
  it("computes counts, rates and changes", () => {
    expect(metrics.booked).toBe(5);
    expect(metrics.held).toBe(4);
    expect(metrics.verified).toBe(2);
    expect(metrics.noShow).toBe(1);
    expect(metrics.prev.held).toBe(2);
    expect(metrics.change.held).toBe(100);
    expect(metrics.notQualifiedReasons[0]).toEqual({ reason: "No budget", count: 1 });
  });
  it("ranks campaigns by meetings", () => {
    expect(metrics.topCampaigns.map((c) => c.name)).toEqual(["VP Sales US", "Ops EU"]);
    expect(metrics.topCampaigns[0]).toMatchObject({ meetings: 2, positiveReplies: 14 });
  });
});

describe("number guard", () => {
  it("accepts numbers that come from the metrics", () => {
    expect(
      unknownNumbers(
        `We held ${metrics.held} meetings, up ${metrics.change.held}% on last week's ${metrics.prev.held}. 14 positive replies.`,
        metrics,
      ),
    ).toEqual([]);
  });
  it("ignores years, dates and quarters", () => {
    expect(unknownNumbers("Week of Nov 23, 2026 — strongest week of Q4.", metrics)).toEqual([]);
  });
  it("flags invented numbers", () => {
    expect(unknownNumbers("We held 12 meetings and booked $45,000 in pipeline.", metrics)).toEqual([
      12, 45000,
    ]);
  });
});

describe("template fallback", () => {
  it("produces a valid draft with only real numbers", () => {
    const d = templateDraft("Brightwave", metrics);
    expect(reportDraftSchema.safeParse(d).success).toBe(true);
    const md = draftToMarkdown(d);
    expect(unknownNumbers(`${d.headline} ${md}`, metrics)).toEqual([]);
    expect(md).toContain("Plan for next week");
  });
  it("handles an empty week", () => {
    const empty = buildReportMetrics({
      current: [],
      previous: [],
      upcomingNextWeek: 0,
      campaigns: [],
      now,
    });
    const d = templateDraft("Acme", empty);
    expect(d.tone).toBe("concerned");
    expect(reportDraftSchema.safeParse(d).success).toBe(true);
  });
});

describe("prompt facts and label guard", () => {
  it("describes metrics in plain English with % and worded changes", () => {
    const f = metricsForPrompt(metrics);
    expect(f).toContain("Meetings held: 4 (last week 2, up 100%)");
    expect(f).toContain("No budget (1)");
    expect(f).not.toMatch(/noShow|qualifiedRate|topCampaigns/);
  });
  it("flags code-style identifiers but not normal words", () => {
    expect(leakedIdentifiers("We kept a 100% show rate with 0 noShow events and a qualifiedRate of 67.")).toEqual(["noShow", "qualifiedRate"]);
    expect(leakedIdentifiers("Show rate held at 100%, and the Ecommerce ops campaign led.")).toEqual([]);
    expect(leakedIdentifiers("upcoming_next_week was 0")).toEqual(["upcoming_next_week"]);
  });
});
