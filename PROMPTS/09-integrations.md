# 09 — Integrations

**Goal:** agencies connect their existing tools in minutes, and data flows in reliably, never double-counted and never silently broken.
**Depends on:** 02, 06, 07. Real API keys are needed for live testing; until then build against recorded fixtures and demo mode.

## Architecture (build first)
- **Provider adapter interface** in `src/lib/integrations/`:
  ```ts
  interface ProviderAdapter {
    id: IntegrationProvider;
    validateCredentials(creds): Promise<Result>;
    listCampaigns(ctx): Promise<Campaign[]>;
    syncEvents(ctx, since): Promise<NormalizedEvent[]>;   // polling
    parseWebhook(req): Promise<NormalizedEvent[]>;        // push
    verifyWebhookSignature(req, secret): boolean;
  }
  ```
- **Normalized event** shape (Zod): type, occurred_at, provider, provider_event_id, lead {email, name, title, company}, campaign external_id, raw.
- **Ingestion pipeline:** webhook or poll → Zod parse → log in `webhook_deliveries` → upsert lead → insert event (`ON CONFLICT (provider, provider_event_id) DO NOTHING`) → if `meeting_booked`, create or attach a meeting → if held signal, transition through the ledger.
- **Credentials:** encrypted at rest (AES-GCM using a server-only key from env), decrypted only server-side, and never sent to the browser. The UI shows only the last 4 characters.
- **Sync cron:** every 15 min per active integration, incremental (`since = last_synced_at - 5 min` overlap; idempotency handles the duplicates). Exponential backoff on 429/5xx.
- **Health:** after 3 consecutive failures → status `error` + notification + email with a "how to fix" link. Auto-recovers on success.

## Providers (MVP)
| Provider | Method | What we pull | Notes |
|---|---|---|---|
| **Smartlead** | API key; webhooks where available, plus polling | campaigns, leads, replies, category (interested / meeting booked) | Verify current API docs before coding |
| **Instantly** | API key (v2); webhooks plus polling | campaigns, leads, replies, interest status, meeting booked | Verify current API docs before coding |
| **Cal.com** | Webhook (BOOKING_CREATED / RESCHEDULED / CANCELLED, MEETING_ENDED if available) | bookings → meetings | Free plan supports webhooks; verify |
| **Calendly** | Webhook (invitee.created / canceled) | bookings → meetings | Webhooks may need a paid Calendly plan; verify |
| **Fathom / Fireflies** | Webhook on meeting processed | held signal + recording link + summary as evidence | Match to a meeting by attendee email and time window (±2h) |
| **Manual** | UI | mark held, add evidence | Always available |

## Matching logic (`src/lib/integrations/match.ts`)
- A booking matches a lead by attendee email (case-insensitive), then by name + company domain.
- The client is resolved from the campaign mapping; otherwise "Unassigned" with a prompt to map.
- Held-signal matching: same attendee email, recording start within ±2h of scheduled_for. Ambiguous → put in a "Needs review" queue rather than guessing.

## UI (`/app/integrations`)
- Cards per provider: connect, status, last sync, events in 24h, and "Sync now".
- **Connect flow:** paste API key → validate live → show campaigns found → map to clients → done.
- **Webhook providers:** show the unique webhook URL + secret with copy buttons and step-by-step setup instructions with screenshots or links, then a "Send test event" check showing ✓ when received.
- **Activity log:** the last 100 deliveries with status; failures expandable to show a readable error and a "Retry" button.

## Rules
- Fixture-based tests for each adapter (saved real-shaped payloads, with no secrets) covering parsing, signature check and idempotency.
- Rate-limit-friendly: respect provider limits and spread polling.
- Webhook endpoints respond fast (< 1 s). Do heavy work after the response or in a queue.

## Done when
- [ ] The same webhook sent 5 times creates exactly 1 event and 1 meeting (test)
- [ ] An invalid signature is rejected and logged
- [ ] Revoking an API key → integration shows `error` with fix instructions within one sync cycle
- [ ] Cal.com booking → meeting appears in Heldproof in < 10 s
- [ ] Fathom/Fireflies webhook → meeting moves to held with evidence attached

## Don't
- Don't send emails or take any action inside the agency's sending tools (read-only).
- Don't log raw credentials or full webhook payloads containing secrets.
