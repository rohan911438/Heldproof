-- Performance + concurrency hardening.
-- Indexes for hot read paths and for foreign keys that cascade on agency/lead/meeting deletes,
-- and a 'sending' claim state so overlapping email-queue runs can never double-send.

-- Hot read paths
create index if not exists webhook_deliveries_agency_time_idx on public.webhook_deliveries (agency_id, received_at desc);
create index if not exists meetings_campaign_idx on public.meetings (campaign_id) where campaign_id is not null;
create index if not exists meetings_invoice_idx on public.meetings (invoice_id) where invoice_id is not null;
create index if not exists invoice_lines_meeting_idx on public.invoice_lines (meeting_id) where meeting_id is not null;
create index if not exists email_log_sent_idx on public.email_log (sent_at desc) where status = 'sent';
create index if not exists integration_review_items_integration_idx on public.integration_review_items (integration_id);

-- Cascades (agency purge, lead delete, meeting reschedule chains)
create index if not exists events_lead_idx on public.events (lead_id) where lead_id is not null;
create index if not exists meeting_evidence_agency_idx on public.meeting_evidence (agency_id);
create index if not exists meeting_events_agency_idx on public.meeting_events (agency_id);
create index if not exists notifications_agency_idx on public.notifications (agency_id);
create index if not exists email_log_agency_idx on public.email_log (agency_id) where agency_id is not null;
create index if not exists invites_client_idx on public.invites (client_id) where client_id is not null;
create index if not exists meetings_rescheduled_from_idx on public.meetings (rescheduled_from) where rescheduled_from is not null;

-- Email queue claim state
alter table public.email_log drop constraint if exists email_log_status_check;
alter table public.email_log add constraint email_log_status_check
  check (status in ('sent', 'queued', 'sending', 'skipped', 'failed'));
