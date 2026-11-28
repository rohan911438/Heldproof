# 06 — Verified Meeting Ledger (the core of the product)

**Goal:** a trustworthy, auditable record of every meeting from booked to invoiced. This is what we sell, so it must be correct, explainable and hard to dispute.
**Depends on:** 02, 03, 04, 05.

## State machine
```
BOOKED ──► HELD ──► CLIENT_VERIFIED ──► PAYABLE ──► INVOICED
  │  ▲       │            │
  │  │       ▼            ▼
  │  └── RESCHEDULED   NOT_QUALIFIED (reason required)
  ▼        NO_SHOW
CANCELLED
Any of HELD / CLIENT_VERIFIED / PAYABLE ──► DISPUTED ──► (resolved back to a state)
```

### Allowed transitions (single source of truth: `src/lib/ledger/transitions.ts`, mirrored in SQL)
| From | To | Who | Requirements |
|---|---|---|---|
| booked | held | agency, integration | held_at; evidence recommended (warning if none) |
| booked | no_show | agency, integration | — |
| booked | cancelled | agency, integration | cancel_reason |
| booked | rescheduled | agency, integration | new scheduled_for; creates a new meeting linked by `rescheduled_from` |
| held | client_verified | client approver, system (auto-confirm) | — |
| held | not_qualified | client approver | reason from a list + optional note |
| client_verified | payable | system (billing rules) | — |
| not_qualified | disputed | agency | comment |
| held / client_verified / payable | disputed | client approver, agency | comment |
| disputed | client_verified / not_qualified / held | agency + client agreement | resolution note |
| payable | invoiced | system (invoice created) | invoice_id |
| no_show | rescheduled | agency | — |

- **Not-qualified reasons:** wrong persona, wrong company size, no budget, no need, duplicate/existing customer, other.
- **Auto-confirm:** if a held meeting gets no client response within `clients.auto_confirm_days` (default 3), the system verifies it with actor `system` and the note "Auto-confirmed after N days without response". The client gets a reminder at half the window. Run as a cron job.
- **Payable rules:** `per_held` → payable at held. `per_qualified` → payable at client_verified. `retainer` → never per-meeting payable (tracked for reporting). `hybrid` → retainer + per qualified.

## Build this
1. **Pure TypeScript ledger module** (`src/lib/ledger/`): `canTransition`, `nextStates`, `requirementsFor` and `computeBillingStatus`, with no I/O so it's fully unit-testable.
2. **Server Actions** wrapping the SQL `transition_meeting` RPC, with auth checks, Zod input and optimistic UI.
3. **Meetings list (`/app/meetings`):**
   - DataTable with columns: lead (name, title, company), client, scheduled for, state badge, evidence count, billing status, source.
   - Filters (client, state, date range, source, has-evidence), saved views ("Needs evidence", "Awaiting client", "Disputed", "Payable this month").
   - Bulk actions: mark held, mark no-show, request verification.
4. **Meeting detail (sheet or page):**
   - Header with lead and company, state badge, and next-action buttons (only valid next states are shown).
   - Evidence panel: add link, upload file (max 10 MB, to Storage), add note; auto-attached evidence from integrations.
   - Timeline from `meeting_events` (who, when, from → to, note).
   - Dispute thread with comments from both sides.
   - Billing panel: rule applied, amount, invoice link.
5. **Manual create meeting:** for bookings outside any integration (lead, client, time, source = manual).
6. **Duplicate detection:** same lead + client within 14 days → warn and offer to merge.
7. **Evidence score:** a simple strength indicator (none / weak / strong) based on evidence kinds, shown on list and detail. It encourages agencies to attach proof.

## Rules
- The state can **only** change through `transition_meeting`. No direct updates to `meetings.state` anywhere.
- Every change is visible in the timeline immediately.
- Times are stored in UTC and shown in the viewer's timezone, with the timezone label.

## Done when
- [ ] 100% unit test coverage on `src/lib/ledger/`, including every illegal transition
- [ ] Playwright: book → held (with evidence) → client verifies in portal → payable
- [ ] Playwright: dispute opened by client → comment thread → resolved by agency
- [ ] Auto-confirm cron verified with a fake clock in tests
- [ ] Reschedule keeps the link to the original meeting

## Don't
- Don't allow deleting meetings. Use cancel or archive; history is evidence.
- Don't let integrations skip states (e.g. booked → client_verified).
