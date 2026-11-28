/**
 * Plans and entitlements: the single source of truth for what each plan
 * includes. Always check access through can()/limit(), never by plan name.
 */

export type PlanId = "free" | "starter" | "growth" | "scale";
export type PlanStatus = "trialing" | "active" | "past_due" | "canceled";

export type Feature =
  | "client_portal"
  | "ai_reports"
  | "verified_ledger"
  | "client_verification"
  | "invoicing"
  | "retention_radar"
  | "custom_domain"
  | "api"
  | "remove_branding"
  | "priority_support";

export type Plan = {
  id: PlanId;
  name: string;
  priceMonthly: number; // USD
  priceAnnualMonthly: number; // USD per month, billed yearly (2 months free)
  clientLimit: number; // Infinity = unlimited
  aiReportsPerMonth: number;
  features: readonly Feature[];
  tagline: string;
  highlights: readonly string[];
};

const STARTER_FEATURES: Feature[] = ["client_portal", "ai_reports"];
const GROWTH_FEATURES: Feature[] = [
  ...STARTER_FEATURES,
  "verified_ledger",
  "client_verification",
  "invoicing",
  "retention_radar",
];

export const PLANS: Record<PlanId, Plan> = {
  free: {
    id: "free",
    name: "Free",
    priceMonthly: 0,
    priceAnnualMonthly: 0,
    clientLimit: 1,
    aiReportsPerMonth: 1,
    features: [],
    tagline: "Try Heldproof with one client.",
    highlights: ["1 client", "Cross-tool dashboard", "1 AI report per month"],
  },
  starter: {
    id: "starter",
    name: "Starter",
    priceMonthly: 79,
    priceAnnualMonthly: 66,
    clientLimit: 5,
    aiReportsPerMonth: Infinity,
    features: STARTER_FEATURES,
    tagline: "Show clients what you deliver.",
    highlights: ["Up to 5 clients", "White-label client portal", "AI weekly reports", "Booked and held tracking"],
  },
  growth: {
    id: "growth",
    name: "Growth",
    priceMonthly: 199,
    priceAnnualMonthly: 166,
    clientLimit: 20,
    aiReportsPerMonth: Infinity,
    features: GROWTH_FEATURES,
    tagline: "Prove every meeting. Invoice without disputes.",
    highlights: [
      "Up to 20 clients",
      "Everything in Starter",
      "Verified meeting ledger",
      "One-click client verification",
      "Evidence-backed invoices",
    ],
  },
  scale: {
    id: "scale",
    name: "Scale",
    priceMonthly: 399,
    priceAnnualMonthly: 333,
    clientLimit: Infinity,
    aiReportsPerMonth: Infinity,
    features: [...GROWTH_FEATURES, "custom_domain", "api", "remove_branding", "priority_support"],
    tagline: "For agencies running outbound at scale.",
    highlights: ["Unlimited clients", "Everything in Growth", "Remove Heldproof branding", "Custom portal domain", "Priority support"],
  },
};

export const PLAN_ORDER: PlanId[] = ["free", "starter", "growth", "scale"];

export type EntitlementSubject = {
  plan: PlanId;
  plan_status: PlanStatus;
  trial_ends_at: string | null;
  current_period_end?: string | null;
};

/** The plan that actually applies right now (expired trials fall back to Free). */
export function effectivePlan(a: EntitlementSubject, now = new Date()): PlanId {
  if (a.plan_status === "trialing") {
    return a.trial_ends_at && new Date(a.trial_ends_at) > now ? a.plan : "free";
  }
  if (a.plan_status === "canceled") {
    return a.current_period_end && new Date(a.current_period_end) > now ? a.plan : "free";
  }
  return a.plan; // active or past_due (grace period handled by isReadOnly)
}

export function can(a: EntitlementSubject, feature: Feature, now = new Date()): boolean {
  return PLANS[effectivePlan(a, now)].features.includes(feature);
}

export function limit(a: EntitlementSubject, key: "clients" | "aiReports", now = new Date()): number {
  const plan = PLANS[effectivePlan(a, now)];
  return key === "clients" ? plan.clientLimit : plan.aiReportsPerMonth;
}

/** Past-due accounts get a 7-day grace period, then become read-only. Data is never deleted. */
export const GRACE_DAYS = 7;
export function isReadOnly(a: EntitlementSubject & { current_period_end?: string | null }, now = new Date()): boolean {
  if (a.plan_status !== "past_due") return false;
  const since = a.current_period_end ? new Date(a.current_period_end) : now;
  return now.getTime() - since.getTime() > GRACE_DAYS * 86_400_000;
}

/** The cheapest plan that includes a feature (for upgrade prompts). */
export function planFor(feature: Feature): Plan {
  const id = PLAN_ORDER.find((p) => PLANS[p].features.includes(feature)) ?? "scale";
  return PLANS[id];
}
