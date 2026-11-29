import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: () => ({}) }));

const { lifecycleStepDue } = await import("@/server/lifecycle");
const { crossesAlertThreshold } = await import("@/lib/email/send");

describe("lifecycleStepDue", () => {
  const base = { hasIntegration: false, hasClientInvite: false };
  it("welcomes on day 0", () => expect(lifecycleStepDue({ ...base, ageDays: 0.2 })).toBe("welcome"));
  it("nudges to connect a tool on days 1-2 only if none connected", () => {
    expect(lifecycleStepDue({ ...base, ageDays: 1.5 })).toBe("connect_tool");
    expect(lifecycleStepDue({ ...base, ageDays: 1.5, hasIntegration: true })).toBeNull();
  });
  it("nudges to invite a client on days 3-6 only if none invited", () => {
    expect(lifecycleStepDue({ ...base, ageDays: 4 })).toBe("invite_client");
    expect(lifecycleStepDue({ ...base, ageDays: 4, hasClientInvite: true })).toBeNull();
  });
  it("recaps on day 7 and stops after day 10", () => {
    expect(lifecycleStepDue({ ...base, ageDays: 7.1, hasIntegration: true, hasClientInvite: true })).toBe("week_recap");
    expect(lifecycleStepDue({ ...base, ageDays: 11 })).toBeNull();
  });
});

describe("crossesAlertThreshold", () => {
  it("fires exactly once, on the send that reaches 80%", () => {
    const fired = Array.from({ length: 100 }, (_, sentBefore) => crossesAlertThreshold(sentBefore, 95)).filter(Boolean);
    expect(fired).toHaveLength(1);
    expect(crossesAlertThreshold(75, 95)).toBe(true); // 76 = ceil(95 * 0.8)
  });
});
