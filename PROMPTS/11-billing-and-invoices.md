# 11 — Billing Rules and Invoices (for the agency's clients)

**Goal:** at month end, the agency opens Billing and sees exactly what each client owes, with every line backed by a verified meeting and its evidence. They export or send it in a minute, with no disputes.
**Depends on:** 06, 08.

> This is the agency billing **their clients**. Our own subscriptions are prompt 14.

## Build this
1. **Billing rules per client** (client → Settings → Billing):
   - Model: `per_held`, `per_qualified`, `retainer`, `hybrid` (retainer + per qualified).
   - Price per meeting, retainer amount, currency (USD/EUR/GBP/INR to start), optional monthly cap, optional minimum.
   - Versioned by `effective_from`, so changing a price never rewrites past months.
2. **Billing overview (`/app/billing`):**
   - Month picker; one row per client: payable meetings, amount, retainer, total, status (no invoice / draft / sent / paid).
   - Warnings: meetings still awaiting verification (could become payable), open disputes (excluded until resolved).
3. **Create invoice (draft):**
   - Lines are pulled automatically: one per payable meeting (lead, company, date, state, evidence link) + a retainer line.
   - Agency can remove a line (requires a reason, logged) or add a custom line.
   - Invoice number sequence per agency (e.g. `HP-2026-0001`, configurable prefix).
   - Creating the invoice transitions its meetings to `invoiced` through the ledger.
4. **Exports:**
   - **PDF:** agency branding, line items, and an **evidence appendix** (per meeting: date, attendee, held proof, verified by whom and when). Generate server-side with a Workers-compatible approach (e.g. `pdf-lib` or `@react-pdf/renderer`; verify it runs on Workers).
   - **CSV:** for accounting tools.
   - **Shareable evidence link:** a read-only page the client can open to see proof for every line.
5. **Status tracking:** mark sent / paid / void. Voiding returns meetings to `payable` (logged).

## Rules
- Money stored as integer cents; never floats. Currency is stored on every invoice.
- Pure, unit-tested function: `calculateInvoice(meetings, rules, period)`.
- Amounts are always reproducible from the ledger and rules for that period.

## Done when
- [ ] Unit tests for every billing model, caps, minimums, mid-month price change and a voided invoice
- [ ] PDF renders correctly (logo, lines, appendix) and opens on mobile
- [ ] Playwright: month end → create invoice → export PDF → meetings show `invoiced`
- [ ] Disputed meetings are never on an invoice

## Don't
- Don't collect payments for agencies in the MVP (Stripe invoicing is v2).
- Don't allow editing a sent invoice. Void and recreate instead.
