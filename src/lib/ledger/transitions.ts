/**
 * Meeting ledger rules. Pure functions only (no I/O), fully unit-tested.
 * MUST mirror public.meeting_transitions in
 * supabase/migrations/20261128000003_meeting_ledger.sql.
 */

export const MEETING_STATES = [
  "booked",
  "rescheduled",
  "cancelled",
  "no_show",
  "held",
  "client_verified",
  "not_qualified",
  "disputed",
] as const;
export type MeetingState = (typeof MEETING_STATES)[number];

export const BILLING_STATUSES = [
  "not_billable",
  "pending",
  "payable",
  "invoiced",
  "paid",
  "written_off",
] as const;
export type BillingStatus = (typeof BILLING_STATUSES)[number];

export const BILLING_MODELS = ["per_held", "per_qualified", "retainer", "hybrid"] as const;
export type BillingModel = (typeof BILLING_MODELS)[number];

export type ActorCategory = "agency" | "client" | "system";

export const NOT_QUALIFIED_REASONS = [
  "wrong_persona",
  "wrong_company_size",
  "no_budget",
  "no_need",
  "duplicate",
  "existing_customer",
  "other",
] as const;
export type NotQualifiedReason = (typeof NOT_QUALIFIED_REASONS)[number];

export const NOT_QUALIFIED_REASON_LABELS: Record<NotQualifiedReason, string> = {
  wrong_persona: "Wrong persona or seniority",
  wrong_company_size: "Wrong company size",
  no_budget: "No budget",
  no_need: "No need or interest",
  duplicate: "Duplicate meeting",
  existing_customer: "Already a customer or in pipeline",
  other: "Other",
};

type Transition = { from: MeetingState; to: MeetingState; actors: readonly ActorCategory[] };

export const TRANSITIONS: readonly Transition[] = [
  { from: "booked", to: "held", actors: ["agency", "system"] },
  { from: "booked", to: "no_show", actors: ["agency", "system"] },
  { from: "booked", to: "cancelled", actors: ["agency", "system"] },
  { from: "booked", to: "rescheduled", actors: ["agency", "system"] },
  { from: "no_show", to: "rescheduled", actors: ["agency"] },
  { from: "no_show", to: "held", actors: ["agency"] },
  { from: "held", to: "client_verified", actors: ["client", "system"] },
  { from: "held", to: "not_qualified", actors: ["client"] },
  { from: "held", to: "disputed", actors: ["agency", "client"] },
  { from: "client_verified", to: "disputed", actors: ["agency", "client"] },
  { from: "not_qualified", to: "disputed", actors: ["agency"] },
  { from: "disputed", to: "held", actors: ["agency"] },
  { from: "disputed", to: "client_verified", actors: ["agency"] },
  { from: "disputed", to: "not_qualified", actors: ["agency"] },
];

export function canTransition(from: MeetingState, to: MeetingState, actor: ActorCategory): boolean {
  return TRANSITIONS.some((t) => t.from === from && t.to === to && t.actors.includes(actor));
}

export function isValidTransition(from: MeetingState, to: MeetingState): boolean {
  return TRANSITIONS.some((t) => t.from === from && t.to === to);
}

export function nextStates(from: MeetingState, actor: ActorCategory): MeetingState[] {
  return TRANSITIONS.filter((t) => t.from === from && t.actors.includes(actor)).map((t) => t.to);
}

export type TransitionInput = {
  note?: string | null;
  reason?: NotQualifiedReason | null;
  newScheduledFor?: string | Date | null;
};

/** Returns the list of missing requirements (empty = OK). Mirrors the SQL checks. */
export function missingRequirements(
  from: MeetingState,
  to: MeetingState,
  input: TransitionInput,
): string[] {
  const missing: string[] = [];
  const note = input.note?.trim() ?? "";
  if (to === "not_qualified" && !input.reason) missing.push("A reason is required");
  if (to === "cancelled" && !note) missing.push("A cancellation reason is required");
  if (to === "rescheduled" && !input.newScheduledFor) missing.push("A new date is required");
  if (to === "disputed" && !note) missing.push("Please explain the dispute");
  if (from === "disputed" && !note) missing.push("A resolution note is required");
  return missing;
}

/** Billing status for a state under a billing model. Mirrors public.compute_billing_status. */
export function computeBillingStatus(
  state: MeetingState,
  model: BillingModel | null | undefined,
  current: BillingStatus = "pending",
): BillingStatus {
  if (current === "invoiced" || current === "paid" || current === "written_off") return current;
  if (!model || model === "retainer") return "not_billable";
  if (state === "cancelled" || state === "no_show" || state === "rescheduled") return "not_billable";
  if (state === "disputed") return "pending";
  if (model === "per_held" && (state === "held" || state === "client_verified" || state === "not_qualified"))
    return "payable";
  if ((model === "per_qualified" || model === "hybrid") && state === "client_verified") return "payable";
  if ((model === "per_qualified" || model === "hybrid") && state === "not_qualified") return "not_billable";
  return "pending";
}

/**
 * The single "stage" shown in the UI, combining lifecycle + billing:
 * Booked → Held → Verified → Payable → Invoiced (plus side states).
 */
export type Stage =
  | MeetingState
  | "payable"
  | "invoiced"
  | "paid";

export function displayStage(state: MeetingState, billing: BillingStatus): Stage {
  if (billing === "paid") return "paid";
  if (billing === "invoiced") return "invoiced";
  if (billing === "payable" && (state === "client_verified" || state === "held" || state === "not_qualified"))
    return state === "client_verified" ? "payable" : state;
  return state;
}

export const STAGE_LABELS: Record<Stage, string> = {
  booked: "Booked",
  rescheduled: "Rescheduled",
  cancelled: "Cancelled",
  no_show: "No-show",
  held: "Held",
  client_verified: "Verified",
  not_qualified: "Not qualified",
  disputed: "Disputed",
  payable: "Payable",
  invoiced: "Invoiced",
  paid: "Paid",
};

export const ACTION_LABELS: Partial<Record<MeetingState, string>> = {
  held: "Mark held",
  no_show: "Mark no-show",
  cancelled: "Cancel",
  rescheduled: "Reschedule",
  client_verified: "Verify as qualified",
  not_qualified: "Not qualified",
  disputed: "Open dispute",
};

/** Evidence strength shown on lists, to nudge agencies to attach proof. */
export type EvidenceStrength = "none" | "weak" | "strong";
const STRONG_KINDS = new Set(["recording", "transcript", "attendance"]);
export function evidenceStrength(kinds: readonly string[]): EvidenceStrength {
  if (kinds.length === 0) return "none";
  if (kinds.some((k) => STRONG_KINDS.has(k))) return "strong";
  return kinds.length >= 2 ? "strong" : "weak";
}
