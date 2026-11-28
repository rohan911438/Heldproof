# 10 — AI Weekly Reports

**Goal:** every Friday, Heldproof drafts a clear, honest weekly report per client. The agency reviews and edits it in under 2 minutes and sends it in bulk. This replaces 3–5 hours of manual reporting.
**Depends on:** 06, 07, 12 (emails). Uses `GEMINI_API_KEY`.

## Build this
1. **AI provider wrapper** `src/lib/ai/`:
   - `generateStructured({ system, prompt, schema })`: calls Gemini `gemini-2.5-flash`, requests JSON, and validates with Zod. On invalid output, retry once with the error message; then fall back to a template-only report.
   - Timeouts (30 s), a retry on 429/5xx with backoff, and token/usage logging (no PII in logs).
   - One file to swap providers later (Claude Haiku).
2. **Metrics builder** (pure, tested): for a client + week, compute booked, held, show rate, verified, qualified rate, not-qualified reasons, top campaigns by positive replies, and week-over-week deltas. **The AI never computes numbers. It only writes the narrative around numbers we give it.**
3. **Report schema (Zod):**
   ```
   { headline, summary (2–3 sentences), wins[], issues[], next_week_plan[],
     meetings_highlight[{meeting_id, why}], tone: "positive"|"neutral"|"concerned" }
   ```
4. **Prompt rules (system prompt):** honest, specific, no hype. Mention numbers only from the provided metrics. If results were weak, say so and give the plan. Plain English. 150–250 words. Never invent meetings, names or numbers.
5. **Report flow:**
   - Cron Friday 06:00 in the agency's timezone → create drafts for all active clients (throttled to respect free Gemini limits).
   - `/app/reports`: list by week, with status per client (draft / approved / sent).
   - **Editor:** metrics block (read-only, auto) + editable narrative (rich text or markdown) + "Regenerate" + "Approve".
   - **Bulk:** "Approve and send all" with a preview of each.
   - Send by email (prompt 12) and publish to the portal's Reports tab. Track opened_at (email open + portal view).
6. **Agency settings:** report day/time, tone preference, signature, CC recipients, "auto-send without review" (off by default).

## Rules
- Hallucination guard: after generation, check that every number in the text appears in the metrics. If not, flag the draft "needs review".
- No client data is used for training. Note this in the privacy policy and keep it as a requirement when picking AI providers.
- Free tier limits: queue and space out calls; never fail the whole batch because of one client.

## Done when
- [ ] Unit tests for the metrics builder and the number-guard
- [ ] With demo data, Friday drafts generate for all demo clients, read well and contain only real numbers
- [ ] Gemini down → template report still produced, marked "AI unavailable"
- [ ] Playwright: open draft → edit → approve → sent → visible in portal

## Don't
- Don't send any report without explicit approval unless the agency enabled auto-send.
- Don't put API keys in client-side code.
