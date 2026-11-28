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

-- ─────────────────────────────────────────────────────────────────────────────
-- Cron safety: job leases + idempotent auto-confirm
-- ─────────────────────────────────────────────────────────────────────────────

-- A lease per job name so overlapping cron invocations (Vercel + GitHub + Docker, retries) never run the same job twice at once.
create table if not exists public.job_locks (
  job text primary key,
  locked_until timestamptz not null,
  holder uuid not null
);
alter table public.job_locks enable row level security; -- service role only; no policies

create or replace function public.claim_job(p_job text, p_holder uuid, p_seconds int default 600)
returns boolean
language sql
security definer
set search_path = ''
as $$
  with claimed as (
    insert into public.job_locks as l (job, locked_until, holder)
    values (p_job, now() + make_interval(secs => p_seconds), p_holder)
    on conflict (job) do update
      set locked_until = excluded.locked_until, holder = excluded.holder
      where l.locked_until < now()
    returning 1
  )
  select exists (select 1 from claimed);
$$;

create or replace function public.release_job(p_job text, p_holder uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  delete from public.job_locks where job = p_job and holder = p_holder;
$$;
revoke execute on function public.claim_job(text, uuid, int) from public, anon, authenticated;
revoke execute on function public.release_job(text, uuid) from public, anon, authenticated;

-- Auto-confirm: skip rows another run holds, and never let one bad row abort the batch.
create or replace function public.auto_confirm_meetings()
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
  r record;
  n int := 0;
begin
  for r in
    select m.id, c.auto_confirm_days
      from public.meetings m
      join public.clients c on c.id = m.client_id
     where m.state = 'held'
       and m.held_at < now() - make_interval(days => c.auto_confirm_days)
     order by m.held_at
     limit 500
     for update of m skip locked
  loop
    begin
      perform public.transition_meeting(
        r.id, 'client_verified',
        format('Auto-confirmed after %s days without a response from the client', r.auto_confirm_days),
        p_actor => 'system', p_verified_via => 'auto_confirm'
      );
      n := n + 1;
    exception when others then
      raise warning 'auto_confirm skipped %: %', r.id, sqlerrm;
    end;
  end loop;
  return n;
end;
$$;
revoke execute on function public.auto_confirm_meetings() from public, anon, authenticated;
