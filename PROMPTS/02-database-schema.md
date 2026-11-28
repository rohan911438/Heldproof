# 02 — Database Schema

**Goal:** the full MVP data model in Postgres, with row-level security and an immutable audit trail, as versioned migrations.
**Depends on:** 01.

## Tables
All tables get `id uuid primary key default gen_random_uuid()`, `created_at timestamptz default now()` and `updated_at` (with a trigger) unless noted.

| Table | Key columns | Notes |
|---|---|---|
| `agencies` | name, slug (unique), logo_path, brand_color, plan (enum), plan_status, trial_ends_at, timezone, settings jsonb | The tenant |
| `agency_members` | agency_id, user_id → auth.users, role (`owner`/`admin`/`member`) | Unique (agency_id, user_id) |
| `clients` | agency_id, name, slug, logo_path, website, status (`active`/`paused`/`archived`), auto_confirm_days int default 3, portal_enabled | An agency's customer |
| `client_members` | client_id, user_id, role (`viewer`/`approver`) | Client users who log into the portal |
| `invites` | agency_id, client_id (nullable), email, role, token_hash, expires_at, accepted_at | Agency team or client invites |
| `integrations` | agency_id, provider (enum), status (`connected`/`error`/`disconnected`), credentials_encrypted, last_synced_at, last_error, webhook_secret | Credentials are never readable by the browser |
| `campaigns` | agency_id, client_id (nullable until mapped), integration_id, external_id, name, status, stats jsonb | Unique (integration_id, external_id) |
| `leads` | agency_id, client_id, email, full_name, title, company, linkedin_url, external_ids jsonb | Unique (agency_id, lower(email)) |
| `events` | agency_id, client_id, campaign_id, lead_id, type (enum: sent/opened/replied/positive_reply/meeting_booked/...), occurred_at, provider, provider_event_id, raw jsonb | **Unique (provider, provider_event_id)** for idempotency |
| `meetings` | agency_id, client_id, lead_id, campaign_id, state (enum), scheduled_for, booked_at, held_at, verified_at, verified_by, not_qualified_reason, cancel_reason, rescheduled_from (self FK), source (enum), external_booking_id, billing_status (enum), invoice_id, amount_cents | The core record |
| `meeting_evidence` | meeting_id, kind (enum: calendar_event/recording/transcript/attendance/note/file/email), url, storage_path, summary, captured_at, source | Proof attached to a meeting |
| `meeting_events` | meeting_id, actor_type (`agency_user`/`client_user`/`system`/`integration`), actor_id, action, from_state, to_state, note, metadata jsonb | **Append-only audit trail.** No update/delete, enforced by RLS and a trigger |
| `disputes` | meeting_id, opened_by, status (`open`/`resolved`), resolution, resolved_by, resolved_at | |
| `dispute_comments` | dispute_id, author_id, author_type, body | |
| `billing_rules` | client_id, model (`per_held`/`per_qualified`/`retainer`/`hybrid`), price_per_meeting_cents, retainer_cents, currency, effective_from | Versioned by effective_from |
| `invoices` | agency_id, client_id, period_start, period_end, number, status (`draft`/`sent`/`paid`/`void`), subtotal_cents, currency, pdf_path, sent_at | |
| `invoice_lines` | invoice_id, meeting_id (nullable), description, quantity, unit_cents, amount_cents | Each meeting line links back to its evidence |
| `reports` | agency_id, client_id, period_start, period_end, status (`draft`/`approved`/`sent`), ai_draft jsonb, final_markdown, metrics jsonb, sent_at, opened_at | |
| `notifications` | user_id, agency_id, type, payload jsonb, read_at | In-app bell |
| `webhook_deliveries` | provider, provider_event_id, received_at, status, error, attempts, payload jsonb | Inbound log for debugging and replay |
| `job_runs` | job, started_at, finished_at, status, details jsonb | Cron observability |

## Enums
- `meeting_state`: `booked`, `rescheduled`, `cancelled`, `held`, `no_show`, `client_verified`, `not_qualified`, `payable`, `invoiced`, `disputed`
- `billing_status`: `not_billable`, `pending`, `payable`, `invoiced`, `paid`, `written_off`
- `integration_provider`: `smartlead`, `instantly`, `heyreach`, `emailbison`, `calcom`, `calendly`, `fathom`, `fireflies`, `manual`, `demo`
- `plan`: `free`, `starter`, `growth`, `scale`

## Security (RLS)
- Enable RLS on **every** table.
- Helper SQL functions (security definer, stable): `is_agency_member(agency_id)`, `agency_role(agency_id)`, `is_client_member(client_id)`.
- Agency members: full access to rows of their own agency (role-gated for destructive actions: only owner/admin can delete clients, change billing or manage integrations).
- Client members: read only their own client's meetings, evidence, reports and invoices. Write is limited to verification actions and dispute comments, through Server Actions or RPCs.
- `integrations.credentials_encrypted`: never selectable by the `authenticated` role. Use a view without that column, or column privileges. Credentials are read only by the server through the secret key.
- `meeting_events`: insert only, no update or delete for anyone. Add a trigger that raises on update/delete.

## Also build
- Indexes on every foreign key, plus `(agency_id, state)`, `(client_id, scheduled_for)` and `(agency_id, occurred_at)` on events.
- A Postgres function `transition_meeting(meeting_id, to_state, actor, note, evidence)` that checks the transition is allowed, updates the meeting and writes the `meeting_events` row **in one transaction**. The allowed transitions match prompt 06.
- Generate TypeScript types (`npm run db:types`).
- `supabase/seed.sql` stays empty; demo data comes in prompt 05.

## Rules
- One migration per logical change, with clear names (`0001_core_tenancy.sql`, `0002_meetings.sql` ...).
- If CLI push isn't possible, give the user the migration SQL to paste into the SQL Editor, in order.

## Done when
- [ ] Migrations apply cleanly on the remote project
- [ ] An RLS test script proves: agency A can't read agency B; a client user can't read another client; nobody can update `meeting_events`
- [ ] `transition_meeting` rejects an illegal transition (e.g. `booked → invoiced`)
- [ ] Types generated and the build passes

## Don't
- Don't store any credential in plain text.
- Don't rely on the frontend to enforce permissions.
