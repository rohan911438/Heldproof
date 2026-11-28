/** Pure matching logic for bookings and held signals. */

export type MatchCandidate = {
  id: string;
  scheduled_for: string;
  state: string;
  lead_email: string | null;
};

export type HeldMatch =
  | { kind: "match"; meetingId: string }
  | { kind: "ambiguous"; candidateIds: string[] }
  | { kind: "none" };

const WINDOW_MS = 2 * 60 * 60 * 1000;
const OPEN_STATES = new Set(["booked", "no_show"]);

/**
 * Held signal → meeting: same attendee email (case-insensitive), recording start within ±2h of scheduled_for.
 * Only meetings that can still move to held are considered. More than one candidate → ambiguous (never guess).
 */
export function matchHeldSignal(
  signal: { started_at: string; attendee_emails: string[] },
  meetings: MatchCandidate[],
): HeldMatch {
  const emails = new Set(signal.attendee_emails.map((e) => e.trim().toLowerCase()).filter(Boolean));
  const t = Date.parse(signal.started_at);
  const hits = meetings.filter(
    (m) =>
      m.lead_email &&
      emails.has(m.lead_email.toLowerCase()) &&
      OPEN_STATES.has(m.state) &&
      Math.abs(Date.parse(m.scheduled_for) - t) <= WINDOW_MS,
  );
  if (hits.length === 1) return { kind: "match", meetingId: hits[0]!.id };
  if (hits.length > 1) return { kind: "ambiguous", candidateIds: hits.map((h) => h.id) };
  return { kind: "none" };
}

const FREE_MAIL = new Set([
  "gmail.com",
  "googlemail.com",
  "outlook.com",
  "hotmail.com",
  "yahoo.com",
  "icloud.com",
  "proton.me",
  "protonmail.com",
  "aol.com",
  "live.com",
]);

export function emailDomain(email: string) {
  const d = email.split("@")[1]?.toLowerCase().trim() ?? "";
  return d && !FREE_MAIL.has(d) ? d : null;
}

export type LeadCandidate = {
  id: string;
  email: string;
  full_name: string | null;
  company_domain: string | null;
};

/** Booking attendee → lead: exact email first, then same name + company domain. */
export function matchLead(
  attendee: { email: string; name?: string | null },
  leads: LeadCandidate[],
): string | null {
  const email = attendee.email.toLowerCase();
  const exact = leads.find((l) => l.email.toLowerCase() === email);
  if (exact) return exact.id;
  const domain = emailDomain(email);
  const name = attendee.name?.trim().toLowerCase();
  if (!domain || !name) return null;
  const byName = leads.filter(
    (l) =>
      l.full_name?.trim().toLowerCase() === name &&
      (l.company_domain?.toLowerCase() ?? emailDomain(l.email)) === domain,
  );
  return byName.length === 1 ? byName[0]!.id : null;
}

/** Attendee emails excluding the agency's own / organizer addresses. */
export function externalAttendees(emails: string[], exclude: string[] = []) {
  const ex = new Set(exclude.map((e) => e.toLowerCase()));
  return [...new Set(emails.map((e) => e.toLowerCase().trim()))].filter(
    (e) => e.includes("@") && !ex.has(e),
  );
}
