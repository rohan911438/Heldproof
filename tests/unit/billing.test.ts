import { describe, expect, it } from "vitest";
import {
  calculateInvoice,
  invoiceCsv,
  monthPeriod,
  ruleOn,
  type BillableMeeting,
  type BillingRule,
} from "@/lib/billing/calculate";

const nov = monthPeriod("2026-11");
const rule = (r: Partial<BillingRule>): BillingRule => ({
  model: "per_qualified",
  price_per_meeting_cents: 50_000,
  retainer_cents: null,
  monthly_cap_cents: null,
  currency: "USD",
  effective_from: "2026-01-01",
  ...r,
});
let n = 0;
const mtg = (day: string, extra: Partial<BillableMeeting> = {}): BillableMeeting => ({
  id: `m${++n}`,
  scheduled_for: `2026-11-${day}T15:00:00Z`,
  state: "client_verified",
  billing_status: "payable",
  amount_cents: null,
  lead_name: "Ada Lovelace",
  company: "Analytical Co",
  ...extra,
});

describe("periods and rule versions", () => {
  it("computes month bounds", () => {
    expect(monthPeriod("2026-11")).toEqual({ start: "2026-11-01", end: "2026-11-30" });
    expect(monthPeriod("2028-02")).toEqual({ start: "2028-02-01", end: "2028-02-29" });
  });
  it("picks the latest rule effective on a date", () => {
    const rules = [
      rule({ effective_from: "2026-01-01" }),
      rule({ effective_from: "2026-11-15", price_per_meeting_cents: 60_000 }),
    ];
    expect(ruleOn(rules, "2026-11-14")?.price_per_meeting_cents).toBe(50_000);
    expect(ruleOn(rules, "2026-11-15")?.price_per_meeting_cents).toBe(60_000);
    expect(ruleOn(rules, "2025-12-31")).toBeNull();
  });
});

describe("calculateInvoice", () => {
  it("per qualified: one line per payable meeting", () => {
    const r = calculateInvoice([mtg("03"), mtg("10")], [rule({})], nov);
    expect(r.lines).toHaveLength(2);
    expect(r.subtotal_cents).toBe(100_000);
    expect(r.meetingCount).toBe(2);
    expect(r.lines[0]!.description).toBe("Ada Lovelace, Analytical Co — Nov 3");
  });
  it("per held uses the same lines (payability is decided by the ledger)", () => {
    const r = calculateInvoice(
      [mtg("03", { state: "held" })],
      [rule({ model: "per_held", price_per_meeting_cents: 30_000 })],
      nov,
    );
    expect(r.subtotal_cents).toBe(30_000);
  });
  it("never bills disputed, pending, invoiced or out-of-period meetings", () => {
    const r = calculateInvoice(
      [
        mtg("03", { state: "disputed", billing_status: "pending" }),
        mtg("04", { billing_status: "invoiced" }),
        { ...mtg("05"), scheduled_for: "2026-10-31T23:00:00Z" },
        mtg("06"),
      ],
      [rule({})],
      nov,
    );
    expect(r.meetingCount).toBe(1);
  });
  it("retainer: a single retainer line, meetings not billed", () => {
    const r = calculateInvoice(
      [mtg("03")],
      [rule({ model: "retainer", retainer_cents: 300_000, price_per_meeting_cents: null })],
      nov,
    );
    expect(r.lines).toEqual([expect.objectContaining({ kind: "retainer", amount_cents: 300_000 })]);
    expect(r.subtotal_cents).toBe(300_000);
  });
  it("hybrid: retainer plus per qualified meeting", () => {
    const r = calculateInvoice(
      [mtg("03"), mtg("04")],
      [rule({ model: "hybrid", retainer_cents: 100_000, price_per_meeting_cents: 25_000 })],
      nov,
    );
    expect(r.subtotal_cents).toBe(150_000);
    expect(r.lines[0]!.kind).toBe("retainer");
  });
  it("applies the monthly cap to meeting charges only", () => {
    const r = calculateInvoice(
      [mtg("03"), mtg("04"), mtg("05")],
      [
        rule({
          model: "hybrid",
          retainer_cents: 100_000,
          price_per_meeting_cents: 50_000,
          monthly_cap_cents: 120_000,
        }),
      ],
      nov,
    );
    expect(r.lines.at(-1)).toMatchObject({ kind: "cap_adjustment", amount_cents: -30_000 });
    expect(r.subtotal_cents).toBe(220_000);
  });
  it("mid-month price change: each meeting keeps the price of its date", () => {
    const rules = [
      rule({ effective_from: "2026-01-01" }),
      rule({ effective_from: "2026-11-15", price_per_meeting_cents: 60_000 }),
    ];
    const r = calculateInvoice([mtg("10"), mtg("20")], rules, nov);
    expect(r.lines.map((l) => l.amount_cents)).toEqual([50_000, 60_000]);
  });
  it("uses the amount locked on the meeting when present", () => {
    const r = calculateInvoice([mtg("10", { amount_cents: 45_000 })], [rule({})], nov);
    expect(r.subtotal_cents).toBe(45_000);
  });
  it("excludes meetings the agency removed and adds custom lines", () => {
    const a = mtg("10");
    const r = calculateInvoice([a, mtg("11")], [rule({})], nov, {
      excludeIds: [a.id],
      customLines: [
        { description: "Extra list build", amount_cents: 20_000 },
        { description: "  ", amount_cents: 5 },
      ],
    });
    expect(r.meetingCount).toBe(1);
    expect(r.lines.at(-1)).toMatchObject({ kind: "custom", amount_cents: 20_000 });
    expect(r.subtotal_cents).toBe(70_000);
  });
  it("a voided invoice's meetings return to payable and are billed again", () => {
    // void_invoice() sets billing_status back to 'payable'; the calculator then includes them.
    const back = mtg("12", { billing_status: "payable" });
    expect(calculateInvoice([back], [rule({})], nov).meetingCount).toBe(1);
  });
  it("warns when there is no rule", () => {
    expect(calculateInvoice([mtg("03")], [], nov).warnings[0]).toMatch(/No billing rule/);
  });
});

describe("invoiceCsv", () => {
  it("quotes and neutralises formulas", () => {
    const csv = invoiceCsv({
      number: "INV-2026-0001",
      currency: "USD",
      lines: [
        {
          kind: "custom",
          description: '=HYPERLINK("x"), "quoted"',
          quantity: 1,
          unit_cents: 1234,
          amount_cents: 1234,
        },
      ],
    });
    expect(csv.split("\n")[1]).toBe(
      `INV-2026-0001,custom,"'=HYPERLINK(""x""), ""quoted""",,1,12.34,12.34,USD`,
    );
  });
});
