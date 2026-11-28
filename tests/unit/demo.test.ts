import { describe, expect, it } from "vitest";
import { generateDemoData } from "@/lib/demo/generate";
import { isValidTransition, type MeetingState } from "@/lib/ledger/transitions";

const opts = {
  agencyId: "11111111-1111-4111-8111-111111111111",
  ownerId: "22222222-2222-4222-8222-222222222222",
  now: new Date("2026-11-28T12:00:00Z"),
};

describe("demo data", () => {
  const data = generateDemoData(opts);

  it("is deterministic", () => {
    const again = generateDemoData(opts);
    expect(again.meetings.map((m) => m.id)).toEqual(data.meetings.map((m) => m.id));
  });

  it("produces believable volumes", () => {
    expect(data.clients).toHaveLength(4);
    expect(data.leads.length).toBeGreaterThan(300);
    expect(data.events.length).toBeGreaterThan(1500);
    expect(data.meetings.length).toBeGreaterThanOrEqual(50);
    expect(data.meetings.length).toBeLessThanOrEqual(200);
  });

  it("covers every important meeting state", () => {
    const states = new Set(data.meetings.map((m) => m.state));
    for (const s of ["booked", "held", "client_verified", "not_qualified", "no_show", "disputed", "rescheduled"]) {
      expect(states.has(s), `missing state ${s}`).toBe(true);
    }
  });

  it("gives every meeting a valid audit history ending in its current state", () => {
    for (const m of data.meetings) {
      const history = data.meetingEvents
        .filter((e) => e.meeting_id === m.id && e.action === "transition")
        .sort((a, b) => String(a.created_at).localeCompare(String(b.created_at)));
      let state: MeetingState = "booked";
      for (const e of history) {
        expect(e.from_state).toBe(state);
        expect(isValidTransition(e.from_state as MeetingState, e.to_state as MeetingState)).toBe(true);
        state = e.to_state as MeetingState;
      }
      expect(state).toBe(m.state);
      expect(data.meetingEvents.some((e) => e.meeting_id === m.id && e.action === "created")).toBe(true);
    }
  });

  it("never uses deliverable email addresses", () => {
    for (const l of data.leads) expect(String(l.email)).toMatch(/\.example$/);
  });

  it("has unique event idempotency keys", () => {
    const keys = data.events.map((e) => e.provider_event_id);
    expect(new Set(keys).size).toBe(keys.length);
  });

  it("only schedules future meetings as booked", () => {
    for (const m of data.meetings) {
      if (new Date(String(m.scheduled_for)) > opts.now) expect(m.state).toBe("booked");
    }
  });
});
