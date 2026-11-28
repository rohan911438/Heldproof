import { describe, expect, it } from "vitest";
import { clientHealth, meetingMetrics, pctChange, periodBounds, pointChange, splitByPeriod, type MetricMeeting } from "@/lib/metrics";

const now = new Date("2026-11-28T12:00:00Z");
const mk = (state: MetricMeeting["state"], extra: Partial<MetricMeeting> = {}): MetricMeeting => ({
  state,
  billing_status: "pending",
  scheduled_for: "2026-11-20T10:00:00Z",
  amount_cents: null,
  ...extra,
});

describe("meetingMetrics", () => {
  it("counts states and rates", () => {
    const m = meetingMetrics(
      [
        mk("client_verified", { billing_status: "payable", amount_cents: 40000 }),
        mk("client_verified", { billing_status: "invoiced", amount_cents: 40000 }),
        mk("not_qualified", { not_qualified_reason: "no_budget" }),
        mk("held"),
        mk("no_show"),
        mk("cancelled"),
        mk("rescheduled"),
        mk("booked", { scheduled_for: "2026-12-02T10:00:00Z" }),
      ],
      now,
    );
    expect(m.booked).toBe(7); // rescheduled original excluded
    expect(m.held).toBe(4);
    expect(m.noShow).toBe(1);
    expect(m.showRate).toBeCloseTo(4 / 5);
    expect(m.qualifiedRate).toBeCloseTo(2 / 3);
    expect(m.awaitingClient).toBe(1);
    expect(m.upcoming).toBe(1);
    expect(m.payableCents).toBe(40000);
    expect(m.invoicedCents).toBe(40000);
    expect(m.notQualifiedReasons).toEqual({ no_budget: 1 });
  });

  it("returns null rates with no data", () => {
    const m = meetingMetrics([], now);
    expect(m.showRate).toBeNull();
    expect(m.qualifiedRate).toBeNull();
  });
});

describe("changes", () => {
  it("computes percentage and point changes safely", () => {
    expect(pctChange(15, 10)).toBe(50);
    expect(pctChange(0, 0)).toBe(0);
    expect(pctChange(5, 0)).toBeNull();
    expect(pointChange(0.8, 0.7)).toBeCloseTo(10);
    expect(pointChange(null, 0.5)).toBeNull();
  });

  it("splits rows into current and previous periods", () => {
    const b = periodBounds(7, now);
    const { current, previous } = splitByPeriod(
      [{ scheduled_for: "2026-11-27T00:00:00Z" }, { scheduled_for: "2026-11-18T00:00:00Z" }, { scheduled_for: "2026-10-01T00:00:00Z" }],
      b,
    );
    expect(current).toHaveLength(1);
    expect(previous).toHaveLength(1);
  });
});

describe("clientHealth", () => {
  it("flags a falling, low-quality client as at risk", () => {
    const cur = meetingMetrics([mk("client_verified"), mk("not_qualified"), mk("not_qualified"), mk("not_qualified")], now);
    const prev = meetingMetrics(Array.from({ length: 10 }, () => mk("client_verified")), now);
    const h = clientHealth(cur, prev, { openDisputes: 1 });
    expect(h.level).toBe("risk");
    expect(h.reasons.length).toBeGreaterThanOrEqual(2);
  });

  it("rates a steady client as good", () => {
    const rows = Array.from({ length: 6 }, () => mk("client_verified"));
    expect(clientHealth(meetingMetrics(rows, now), meetingMetrics(rows, now), { openDisputes: 0 }).level).toBe("good");
  });
});
