import { describe, expect, it } from "vitest";
import { localParts, reportWeekDue } from "@/lib/jobs/schedule";

describe("localParts", () => {
  it("converts to the agency timezone", () => {
    // 2026-11-27 is a Friday. 23:30 UTC is already Saturday 08:30 in Seoul.
    expect(localParts(new Date("2026-11-27T23:30:00Z"), "Asia/Seoul")).toEqual({ dow: 5, hour: 8, date: "2026-11-28" });
    expect(localParts(new Date("2026-11-27T23:30:00Z"), "America/New_York")).toEqual({ dow: 4, hour: 18, date: "2026-11-27" });
  });
  it("falls back to UTC for unknown zones", () => {
    expect(localParts(new Date("2026-11-27T10:00:00Z"), "Not/AZone").hour).toBe(10);
  });
});

describe("reportWeekDue", () => {
  it("is null before Friday 14:00 local", () => {
    expect(reportWeekDue(new Date("2026-11-27T13:59:00Z"), "UTC")).toBeNull();
    expect(reportWeekDue(new Date("2026-11-25T15:00:00Z"), "UTC")).toBeNull(); // Wednesday
    expect(reportWeekDue(new Date("2026-11-30T09:00:00Z"), "UTC")).toBeNull(); // Monday
  });
  it("returns the local week's Monday from Friday 14:00 through Sunday", () => {
    expect(reportWeekDue(new Date("2026-11-27T14:00:00Z"), "UTC")).toBe("2026-11-23");
    expect(reportWeekDue(new Date("2026-11-28T09:00:00Z"), "UTC")).toBe("2026-11-23");
    expect(reportWeekDue(new Date("2026-11-29T23:00:00Z"), "UTC")).toBe("2026-11-23");
  });
  it("uses the agency's local day, not UTC", () => {
    // Friday 14:00 UTC is Friday 23:00 in Seoul (due) but Friday 09:00 in New York (not yet).
    expect(reportWeekDue(new Date("2026-11-27T14:00:00Z"), "Asia/Seoul")).toBe("2026-11-23");
    expect(reportWeekDue(new Date("2026-11-27T14:00:00Z"), "America/New_York")).toBeNull();
    // Sunday 20:00 New York is Monday 01:00 UTC; still New York's catch-up window for the same week.
    expect(reportWeekDue(new Date("2026-11-30T01:00:00Z"), "America/New_York")).toBe("2026-11-23");
  });
});
