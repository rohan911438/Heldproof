import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  MEETING_STATES,
  TRANSITIONS,
  canTransition,
  computeBillingStatus,
  displayStage,
  evidenceStrength,
  isValidTransition,
  missingRequirements,
  nextStates,
  type MeetingState,
} from "@/lib/ledger/transitions";

describe("transitions", () => {
  it("mirrors the SQL transition table exactly", () => {
    const sql = readFileSync("supabase/migrations/20261128000003_meeting_ledger.sql", "utf8");
    const block = sql.split("insert into public.meeting_transitions")[1]!.split(";")[0]!;
    const rows = [...block.matchAll(/\('(\w+)', '(\w+)', '\{([\w,]+)\}'\)/g)].map((m) => ({
      from: m[1],
      to: m[2],
      actors: m[3]!.split(",").sort(),
    }));
    const ts = TRANSITIONS.map((t) => ({ from: t.from, to: t.to, actors: [...t.actors].sort() }));
    expect(rows).toHaveLength(TRANSITIONS.length);
    expect(rows).toEqual(expect.arrayContaining(ts));
  });

  it("allows the happy path booked → held → client_verified", () => {
    expect(canTransition("booked", "held", "agency")).toBe(true);
    expect(canTransition("held", "client_verified", "client")).toBe(true);
  });

  it("never lets the agency verify on the client's behalf", () => {
    expect(canTransition("held", "client_verified", "agency")).toBe(false);
    expect(canTransition("held", "not_qualified", "agency")).toBe(false);
  });

  it("lets the system auto-confirm but not reject", () => {
    expect(canTransition("held", "client_verified", "system")).toBe(true);
    expect(canTransition("held", "not_qualified", "system")).toBe(false);
  });

  it("rejects every transition not in the table", () => {
    const allowed = new Set(TRANSITIONS.map((t) => `${t.from}>${t.to}`));
    for (const from of MEETING_STATES) {
      for (const to of MEETING_STATES) {
        const key = `${from}>${to}`;
        expect(isValidTransition(from, to)).toBe(allowed.has(key));
      }
    }
    expect(isValidTransition("booked", "client_verified")).toBe(false);
    expect(isValidTransition("cancelled", "held")).toBe(false);
  });

  it("terminal states have no next states", () => {
    for (const s of ["cancelled", "rescheduled"] as MeetingState[]) {
      expect(nextStates(s, "agency")).toEqual([]);
      expect(nextStates(s, "client")).toEqual([]);
    }
  });

  it("lists next states per actor", () => {
    expect(nextStates("booked", "agency").sort()).toEqual(["cancelled", "held", "no_show", "rescheduled"]);
    expect(nextStates("held", "client").sort()).toEqual(["client_verified", "disputed", "not_qualified"]);
  });
});

describe("requirements", () => {
  it("requires reasons and notes where the database does", () => {
    expect(missingRequirements("held", "not_qualified", {})).toHaveLength(1);
    expect(missingRequirements("held", "not_qualified", { reason: "no_budget" })).toEqual([]);
    expect(missingRequirements("booked", "cancelled", { note: "  " })).toHaveLength(1);
    expect(missingRequirements("booked", "rescheduled", {})).toHaveLength(1);
    expect(missingRequirements("held", "disputed", {})).toHaveLength(1);
    expect(missingRequirements("disputed", "client_verified", {})).toHaveLength(1);
    expect(missingRequirements("booked", "held", {})).toEqual([]);
  });
});

describe("billing status", () => {
  it("per_held pays for held meetings even if not qualified", () => {
    expect(computeBillingStatus("held", "per_held")).toBe("payable");
    expect(computeBillingStatus("not_qualified", "per_held")).toBe("payable");
    expect(computeBillingStatus("booked", "per_held")).toBe("pending");
    expect(computeBillingStatus("no_show", "per_held")).toBe("not_billable");
  });

  it("per_qualified and hybrid pay only after client verification", () => {
    for (const model of ["per_qualified", "hybrid"] as const) {
      expect(computeBillingStatus("held", model)).toBe("pending");
      expect(computeBillingStatus("client_verified", model)).toBe("payable");
      expect(computeBillingStatus("not_qualified", model)).toBe("not_billable");
    }
  });

  it("retainer and missing rules are never per-meeting billable", () => {
    expect(computeBillingStatus("client_verified", "retainer")).toBe("not_billable");
    expect(computeBillingStatus("client_verified", null)).toBe("not_billable");
  });

  it("disputed meetings are held back as pending", () => {
    expect(computeBillingStatus("disputed", "per_held")).toBe("pending");
  });

  it("never changes invoiced, paid or written-off meetings", () => {
    expect(computeBillingStatus("disputed", "per_held", "invoiced")).toBe("invoiced");
    expect(computeBillingStatus("cancelled", "per_qualified", "paid")).toBe("paid");
    expect(computeBillingStatus("held", "per_held", "written_off")).toBe("written_off");
  });
});

describe("display stage and evidence", () => {
  it("shows the combined pipeline stage", () => {
    expect(displayStage("client_verified", "payable")).toBe("payable");
    expect(displayStage("client_verified", "invoiced")).toBe("invoiced");
    expect(displayStage("held", "pending")).toBe("held");
    expect(displayStage("booked", "pending")).toBe("booked");
  });

  it("rates evidence strength", () => {
    expect(evidenceStrength([])).toBe("none");
    expect(evidenceStrength(["note"])).toBe("weak");
    expect(evidenceStrength(["recording"])).toBe("strong");
    expect(evidenceStrength(["note", "calendar_event"])).toBe("strong");
  });
});
