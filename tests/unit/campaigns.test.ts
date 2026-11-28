import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: () => ({}) }));

const { suggestClient } = await import("@/server/campaigns");

const clients = [
  { id: "a", name: "Northpeak Logistics", slug: "northpeak" },
  { id: "b", name: "Brightwave", slug: "brightwave" },
  { id: "c", name: "Atlas Capital Group", slug: "atlas-capital" },
];

describe("suggestClient", () => {
  it("matches a client name inside the campaign name", () => {
    expect(suggestClient("Brightwave – VP Sales Q3", clients)).toBe("b");
    expect(suggestClient("NorthPeak | Ops leaders EU", clients)).toBe("a");
  });
  it("matches on distinctive tokens regardless of case or punctuation", () => {
    expect(suggestClient("atlas-capital_cfo-outreach", clients)).toBe("c");
  });
  it("returns null when nothing is close", () => {
    expect(suggestClient("Generic SaaS founders", clients)).toBeNull();
    expect(suggestClient("Q3 outbound test", clients)).toBeNull();
  });
});
