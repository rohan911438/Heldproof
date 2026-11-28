import { weekStart } from "@/lib/reports/core";

/** Weekday (Mon=0 … Sun=6), hour and ISO date of `now` in `timeZone`. Falls back to UTC for unknown zones. */
export function localParts(now: Date, timeZone: string): { dow: number; hour: number; date: string } {
  let tz = timeZone;
  try {
    new Intl.DateTimeFormat("en", { timeZone: tz });
  } catch {
    tz = "UTC";
  }
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", { timeZone: tz, weekday: "short", hour: "numeric", hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit" })
      .formatToParts(now)
      .map((p) => [p.type, p.value]),
  );
  const dow = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].indexOf(parts.weekday!);
  return { dow, hour: Number(parts.hour), date: `${parts.year}-${parts.month}-${parts.day}` };
}

export const REPORT_HOUR = 14;

/**
 * The week (Monday ISO date, agency-local) whose Friday report drafts are due, or null.
 * Due from Friday 14:00 local; Saturday and Sunday act as catch-up in case a run was missed.
 * Generation itself is idempotent (existing drafts are skipped), so hourly checks are safe.
 */
export function reportWeekDue(now: Date, timeZone: string): string | null {
  const { dow, hour, date } = localParts(now, timeZone);
  const due = (dow === 4 && hour >= REPORT_HOUR) || dow === 5 || dow === 6;
  return due ? weekStart(new Date(`${date}T00:00:00Z`)) : null;
}
