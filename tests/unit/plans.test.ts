import { describe, expect, it } from "vitest";
import { can, effectivePlan, isReadOnly, limit, planFor } from "@/lib/billing/plans";

const now = new Date("2026-06-15T12:00:00Z");
const future = "2026-07-01T00:00:00Z";
const past = "2026-06-01T00:00:00Z";

describe("entitlements", () => {
  it("gives trialing agencies their trial plan until it ends", () => {
    expect(effectivePlan({ plan: "growth", plan_status: "trialing", trial_ends_at: future }, now)).toBe("growth");
    expect(effectivePlan({ plan: "growth", plan_status: "trialing", trial_ends_at: past }, now)).toBe("free");
  });

  it("keeps canceled plans until the period ends", () => {
    expect(effectivePlan({ plan: "scale", plan_status: "canceled", trial_ends_at: null, current_period_end: future }, now)).toBe("scale");
    expect(effectivePlan({ plan: "scale", plan_status: "canceled", trial_ends_at: null, current_period_end: past }, now)).toBe("free");
  });

  it("gates features by plan", () => {
    const starter = { plan: "starter", plan_status: "active", trial_ends_at: null } as const;
    const growth = { plan: "growth", plan_status: "active", trial_ends_at: null } as const;
    expect(can(starter, "client_portal", now)).toBe(true);
    expect(can(starter, "invoicing", now)).toBe(false);
    expect(can(growth, "invoicing", now)).toBe(true);
    expect(can(growth, "remove_branding", now)).toBe(false);
  });

  it("applies client limits", () => {
    expect(limit({ plan: "free", plan_status: "active", trial_ends_at: null }, "clients", now)).toBe(1);
    expect(limit({ plan: "growth", plan_status: "active", trial_ends_at: null }, "clients", now)).toBe(20);
    expect(limit({ plan: "scale", plan_status: "active", trial_ends_at: null }, "clients", now)).toBe(Infinity);
  });

  it("makes past-due accounts read-only only after the grace period", () => {
    expect(isReadOnly({ plan: "growth", plan_status: "past_due", trial_ends_at: null, current_period_end: "2026-06-12T00:00:00Z" }, now)).toBe(false);
    expect(isReadOnly({ plan: "growth", plan_status: "past_due", trial_ends_at: null, current_period_end: past }, now)).toBe(true);
    expect(isReadOnly({ plan: "growth", plan_status: "active", trial_ends_at: null }, now)).toBe(false);
  });

  it("finds the cheapest plan for a feature", () => {
    expect(planFor("client_portal").id).toBe("starter");
    expect(planFor("invoicing").id).toBe("growth");
    expect(planFor("custom_domain").id).toBe("scale");
  });
});
