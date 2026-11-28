-- Heldproof 0003: the Verified Meeting Ledger
-- A meeting's state can ONLY change through public.transition_meeting(), which
-- validates the transition, applies it, and writes an append-only audit row in
-- one transaction. Billing status is derived from state + the client's billing rule.

create type public.meeting_state as enum (
  'booked', 'rescheduled', 'cancelled', 'no_show',
  'held', 'client_verified', 'not_qualified', 'disputed'
);
create type public.billing_status as enum (
  'not_billable', 'pending', 'payable', 'invoiced', 'paid', 'written_off'
);
create type public.billing_model as enum ('per_held', 'per_qualified', 'retainer', 'hybrid');
create type public.meeting_source as enum (
  'smartlead', 'instantly', 'heyreach', 'emailbison', 'calcom', 'calendly', 'manual', 'demo'
);
create type public.evidence_kind as enum (
  'calendar_event', 'recording', 'transcript', 'attendance', 'note', 'file', 'email', 'link'
);
create type public.not_qualified_reason as enum (
  'wrong_persona', 'wrong_company_size', 'no_budget', 'no_need', 'duplicate', 'existing_customer', 'other'
);

-- ─────────────────────────────────────────────────────────────────────────────
-- Billing rules (versioned per client)
-- ─────────────────────────────────────────────────────────────────────────────
create table public.billing_rules (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.clients (id) on delete cascade,
  model public.billing_model not null,
  price_per_meeting_cents int not null default 0 check (price_per_meeting_cents >= 0),
  retainer_cents int not null default 0 check (retainer_cents >= 0),
  monthly_cap_cents int check (monthly_cap_cents is null or monthly_cap_cents >= 0),
  currency text not null default 'USD' check (currency in ('USD', 'EUR', 'GBP', 'INR', 'CAD', 'AUD')),
  effective_from date not null default current_date,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);
create index billing_rules_client_idx on public.billing_rules (client_id, effective_from desc);

create or replace function public.current_billing_rule(p_client_id uuid, p_on date default current_date)
returns public.billing_rules
language sql
stable
security definer
set search_path = ''
as $$
  select * from public.billing_rules r
  where r.client_id = p_client_id and r.effective_from <= p_on
  order by r.effective_from desc, r.created_at desc
  limit 1;
$$;

-- Pure function: billing status for a state under a billing model.
create or replace function public.compute_billing_status(
  p_state public.meeting_state,
  p_model public.billing_model,
  p_current public.billing_status
)
returns public.billing_status
language sql
immutable
set search_path = ''
as $$
  select case
    when p_current in ('invoiced', 'paid', 'written_off') then p_current
    when p_model is null or p_model = 'retainer' then 'not_billable'::public.billing_status
    when p_state in ('cancelled', 'no_show', 'rescheduled') then 'not_billable'
    when p_state = 'disputed' then 'pending'
    when p_model = 'per_held' and p_state in ('held', 'client_verified', 'not_qualified') then 'payable'
    when p_model in ('per_qualified', 'hybrid') and p_state = 'client_verified' then 'payable'
    when p_model in ('per_qualified', 'hybrid') and p_state = 'not_qualified' then 'not_billable'
    else 'pending'
  end;
$$;

-- ─────────────────────────────────────────────────────────────────────────────
-- Meetings
-- ─────────────────────────────────────────────────────────────────────────────
create table public.meetings (
  id uuid primary key default gen_random_uuid(),
  agency_id uuid not null references public.agencies (id) on delete cascade,
  client_id uuid not null references public.clients (id) on delete cascade,
  lead_id uuid references public.leads (id) on delete set null,
  campaign_id uuid references public.campaigns (id) on delete set null,
  state public.meeting_state not null default 'booked',
  title text,
  scheduled_for timestamptz not null,
  duration_minutes int check (duration_minutes is null or duration_minutes between 1 and 600),
  booked_at timestamptz not null default now(),
  held_at timestamptz,
  verified_at timestamptz,
  verified_by uuid references auth.users (id) on delete set null,
  verified_via text check (verified_via in ('portal', 'email_link', 'auto_confirm', 'dispute_resolution')),
  not_qualified_reason public.not_qualified_reason,
  not_qualified_note text,
  cancel_reason text,
  rescheduled_from uuid references public.meetings (id) on delete set null,
  source public.meeting_source not null default 'manual',
  external_booking_id text,
  billing_status public.billing_status not null default 'pending',
  amount_cents int,
  currency text,
  invoice_id uuid,
  last_reminder_at timestamptz,
  verification_requested_at timestamptz,
  is_demo boolean not null default false,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index meetings_agency_state_idx on public.meetings (agency_id, state);
create index meetings_client_sched_idx on public.meetings (client_id, scheduled_for desc);
create index meetings_agency_sched_idx on public.meetings (agency_id, scheduled_for desc);
create index meetings_lead_idx on public.meetings (lead_id);
create index meetings_billing_idx on public.meetings (client_id, billing_status);
create unique index meetings_external_booking_uidx
  on public.meetings (agency_id, source, external_booking_id) where external_booking_id is not null;
create trigger meetings_updated_at before update on public.meetings
  for each row execute function public.set_updated_at();

create table public.meeting_evidence (
  id uuid primary key default gen_random_uuid(),
  meeting_id uuid not null references public.meetings (id) on delete cascade,
  agency_id uuid not null references public.agencies (id) on delete cascade,
  kind public.evidence_kind not null,
  title text,
  url text,
  storage_path text,
  summary text,
  source text not null default 'manual',
  captured_at timestamptz not null default now(),
  visible_to_client boolean not null default true,
  added_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  check (url is not null or storage_path is not null or summary is not null)
);
create index meeting_evidence_meeting_idx on public.meeting_evidence (meeting_id);

-- Append-only audit trail.
create table public.meeting_events (
  id bigint generated always as identity primary key,
  meeting_id uuid not null references public.meetings (id) on delete cascade,
  agency_id uuid not null references public.agencies (id) on delete cascade,
  actor_type text not null check (actor_type in ('agency_user', 'client_user', 'system', 'integration')),
  actor_id uuid references auth.users (id) on delete set null,
  action text not null,
  from_state public.meeting_state,
  to_state public.meeting_state,
  note text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index meeting_events_meeting_idx on public.meeting_events (meeting_id, created_at);

create or replace function public.forbid_mutation()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception '% is append-only', tg_table_name using errcode = '42501';
end;
$$;
create trigger meeting_events_no_update before update or delete on public.meeting_events
  for each row execute function public.forbid_mutation();

create table public.disputes (
  id uuid primary key default gen_random_uuid(),
  meeting_id uuid not null references public.meetings (id) on delete cascade,
  agency_id uuid not null references public.agencies (id) on delete cascade,
  opened_by uuid references auth.users (id) on delete set null,
  opened_by_type text not null check (opened_by_type in ('agency_user', 'client_user', 'system')),
  status text not null default 'open' check (status in ('open', 'resolved')),
  state_before public.meeting_state not null,
  resolution text,
  resolved_by uuid references auth.users (id) on delete set null,
  resolved_at timestamptz,
  created_at timestamptz not null default now()
);
create index disputes_meeting_idx on public.disputes (meeting_id);
create index disputes_agency_open_idx on public.disputes (agency_id) where status = 'open';

create table public.dispute_comments (
  id uuid primary key default gen_random_uuid(),
  dispute_id uuid not null references public.disputes (id) on delete cascade,
  author_id uuid not null references auth.users (id) on delete cascade,
  author_type text not null check (author_type in ('agency_user', 'client_user')),
  body text not null check (char_length(body) between 1 and 5000),
  created_at timestamptz not null default now()
);
create index dispute_comments_dispute_idx on public.dispute_comments (dispute_id, created_at);

-- Allowed transitions: single source of truth in the database
-- (mirrored in src/lib/ledger/transitions.ts and covered by unit tests).
create table public.meeting_transitions (
  from_state public.meeting_state not null,
  to_state public.meeting_state not null,
  actors text[] not null,   -- any of: agency, client, system
  primary key (from_state, to_state)
);
insert into public.meeting_transitions (from_state, to_state, actors) values
  ('booked', 'held', '{agency,system}'),
  ('booked', 'no_show', '{agency,system}'),
  ('booked', 'cancelled', '{agency,system}'),
  ('booked', 'rescheduled', '{agency,system}'),
  ('no_show', 'rescheduled', '{agency}'),
  ('no_show', 'held', '{agency}'),
  ('held', 'client_verified', '{client,system}'),
  ('held', 'not_qualified', '{client}'),
  ('held', 'disputed', '{agency,client}'),
  ('client_verified', 'disputed', '{agency,client}'),
  ('not_qualified', 'disputed', '{agency}'),
  ('disputed', 'held', '{agency}'),
  ('disputed', 'client_verified', '{agency}'),
  ('disputed', 'not_qualified', '{agency}');

-- Guard: block direct state changes outside transition_meeting().
create or replace function public.guard_meeting_state()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.state is distinct from old.state
     and coalesce(current_setting('heldproof.transition', true), '') <> 'on' then
    raise exception 'Meeting state can only change through transition_meeting()' using errcode = '42501';
  end if;
  return new;
end;
$$;
create trigger meetings_guard_state before update on public.meetings
  for each row execute function public.guard_meeting_state();

-- Before insert: derive billing status and currency from the client's rule.
create or replace function public.before_meeting_insert()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_rule public.billing_rules;
begin
  v_rule := public.current_billing_rule(new.client_id, (new.scheduled_for at time zone 'UTC')::date);
  new.billing_status := public.compute_billing_status(new.state, v_rule.model, coalesce(new.billing_status, 'pending'));
  new.currency := coalesce(new.currency, v_rule.currency, 'USD');
  if new.billing_status = 'payable' and new.amount_cents is null then
    new.amount_cents := v_rule.price_per_meeting_cents;
  end if;
  return new;
end;
$$;
create trigger meetings_before_insert before insert on public.meetings
  for each row execute function public.before_meeting_insert();

-- After insert: write the "created" audit row.
create or replace function public.on_meeting_created()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.meeting_events (meeting_id, agency_id, actor_type, actor_id, action, to_state, metadata)
  values (
    new.id, new.agency_id,
    case when auth.uid() is null then 'integration' else 'agency_user' end,
    auth.uid(), 'created', new.state,
    jsonb_build_object('source', new.source, 'scheduled_for', new.scheduled_for)
  );
  return new;
end;
$$;
create trigger meetings_after_insert after insert on public.meetings
  for each row execute function public.on_meeting_created();

-- ─────────────────────────────────────────────────────────────────────────────
-- transition_meeting(): the only way to change a meeting's state.
-- ─────────────────────────────────────────────────────────────────────────────
create or replace function public.transition_meeting(
  p_meeting_id uuid,
  p_to_state public.meeting_state,
  p_note text default null,
  p_reason public.not_qualified_reason default null,
  p_held_at timestamptz default null,
  p_new_scheduled_for timestamptz default null,
  p_actor text default null,        -- service role only: 'system' | 'integration' | 'client_user' | 'agency_user'
  p_actor_id uuid default null,     -- service role only: user acting (e.g. via email link)
  p_verified_via text default null,
  p_metadata jsonb default '{}'::jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  m public.meetings;
  v_is_service boolean := coalesce(auth.jwt() ->> 'role', '') = 'service_role'
                          or (auth.uid() is null and session_user in ('postgres', 'supabase_admin'));
  v_category text;          -- agency | client | system
  v_actor_type text;
  v_actor_id uuid;
  v_allowed text[];
  v_rule public.billing_rules;
  v_new_id uuid;
  v_billing public.billing_status;
  v_dispute_id uuid;
begin
  select * into m from public.meetings where id = p_meeting_id for update;
  if not found then
    raise exception 'Meeting not found' using errcode = 'P0002';
  end if;

  -- Who is acting?
  if v_is_service and p_actor is not null then
    v_actor_type := p_actor;
    v_actor_id := p_actor_id;
    v_category := case p_actor
      when 'client_user' then 'client'
      when 'agency_user' then 'agency'
      else 'system' end;
    if p_actor = 'client_user' and not exists (
      select 1 from public.client_members cm
      where cm.client_id = m.client_id and cm.user_id = p_actor_id and cm.role = 'approver'
    ) then
      raise exception 'Not allowed: user is not an approver for this client' using errcode = '42501';
    end if;
    if p_actor = 'agency_user' and not exists (
      select 1 from public.agency_members am where am.agency_id = m.agency_id and am.user_id = p_actor_id
    ) then
      raise exception 'Not allowed: user is not a member of this agency' using errcode = '42501';
    end if;
  elsif v_is_service then
    v_actor_type := 'system'; v_category := 'system';
  elsif public.is_agency_member(m.agency_id) then
    v_actor_type := 'agency_user'; v_category := 'agency'; v_actor_id := auth.uid();
  elsif public.is_client_approver(m.client_id) then
    v_actor_type := 'client_user'; v_category := 'client'; v_actor_id := auth.uid();
  else
    raise exception 'Not allowed' using errcode = '42501';
  end if;

  -- Is the transition allowed for this actor?
  select actors into v_allowed from public.meeting_transitions
   where from_state = m.state and to_state = p_to_state;
  if v_allowed is null then
    raise exception 'Invalid transition: % → %', m.state, p_to_state using errcode = '22023';
  end if;
  if not (v_category = any (v_allowed)) then
    raise exception 'Not allowed: % cannot move a meeting from % to %', v_category, m.state, p_to_state
      using errcode = '42501';
  end if;

  -- Requirements
  if p_to_state = 'not_qualified' and p_reason is null then
    raise exception 'A reason is required when marking a meeting not qualified' using errcode = '22023';
  end if;
  if p_to_state = 'cancelled' and coalesce(trim(p_note), '') = '' then
    raise exception 'A cancellation reason is required' using errcode = '22023';
  end if;
  if p_to_state = 'rescheduled' and p_new_scheduled_for is null then
    raise exception 'A new date is required to reschedule' using errcode = '22023';
  end if;
  if p_to_state = 'disputed' and coalesce(trim(p_note), '') = '' then
    raise exception 'Please explain the dispute' using errcode = '22023';
  end if;
  if m.state = 'disputed' and coalesce(trim(p_note), '') = '' then
    raise exception 'A resolution note is required' using errcode = '22023';
  end if;

  perform set_config('heldproof.transition', 'on', true);

  update public.meetings set
    state = p_to_state,
    held_at = case when p_to_state = 'held' then coalesce(p_held_at, m.held_at, least(now(), m.scheduled_for + interval '30 minutes')) else held_at end,
    verified_at = case when p_to_state = 'client_verified' then now() else verified_at end,
    verified_by = case when p_to_state = 'client_verified' then v_actor_id else verified_by end,
    verified_via = case when p_to_state = 'client_verified'
                        then coalesce(p_verified_via, case when v_category = 'system' then 'auto_confirm'
                                                           when m.state = 'disputed' then 'dispute_resolution'
                                                           else 'portal' end)
                        else verified_via end,
    not_qualified_reason = case when p_to_state = 'not_qualified' then p_reason else not_qualified_reason end,
    not_qualified_note = case when p_to_state = 'not_qualified' then p_note else not_qualified_note end,
    cancel_reason = case when p_to_state = 'cancelled' then p_note else cancel_reason end
  where id = m.id;

  -- Reschedule creates a new linked meeting.
  if p_to_state = 'rescheduled' then
    insert into public.meetings (
      agency_id, client_id, lead_id, campaign_id, state, title, scheduled_for, duration_minutes,
      rescheduled_from, source, is_demo, created_by
    ) values (
      m.agency_id, m.client_id, m.lead_id, m.campaign_id, 'booked', m.title, p_new_scheduled_for,
      m.duration_minutes, m.id, m.source, m.is_demo, v_actor_id
    ) returning id into v_new_id;
  end if;

  -- Disputes: open on entry, resolve on exit.
  if p_to_state = 'disputed' then
    insert into public.disputes (meeting_id, agency_id, opened_by, opened_by_type, state_before)
    values (m.id, m.agency_id, v_actor_id, v_actor_type, m.state)
    returning id into v_dispute_id;
    if v_actor_id is not null then
      insert into public.dispute_comments (dispute_id, author_id, author_type, body)
      values (v_dispute_id, v_actor_id, v_actor_type, p_note);
    end if;
  elsif m.state = 'disputed' then
    update public.disputes set status = 'resolved', resolution = p_note, resolved_by = v_actor_id, resolved_at = now()
     where meeting_id = m.id and status = 'open';
  end if;

  -- Billing
  v_rule := public.current_billing_rule(m.client_id, (m.scheduled_for at time zone 'UTC')::date);
  v_billing := public.compute_billing_status(p_to_state, v_rule.model, m.billing_status);
  update public.meetings set
    billing_status = v_billing,
    amount_cents = case when v_billing = 'payable' then v_rule.price_per_meeting_cents else
                     case when v_billing in ('invoiced', 'paid') then amount_cents else null end end,
    currency = coalesce(v_rule.currency, currency)
  where id = m.id;

  insert into public.meeting_events (meeting_id, agency_id, actor_type, actor_id, action, from_state, to_state, note, metadata)
  values (
    m.id, m.agency_id, v_actor_type, v_actor_id, 'transition', m.state, p_to_state, p_note,
    coalesce(p_metadata, '{}'::jsonb)
      || jsonb_strip_nulls(jsonb_build_object(
           'reason', p_reason, 'new_meeting_id', v_new_id, 'billing_status', v_billing,
           'verified_via', p_verified_via))
  );

  perform set_config('heldproof.transition', 'off', true);

  return jsonb_build_object(
    'meeting_id', m.id, 'from_state', m.state, 'to_state', p_to_state,
    'billing_status', v_billing, 'new_meeting_id', v_new_id
  );
end;
$$;

-- Auto-confirm held meetings the client hasn't reviewed in time. Run by cron (service role).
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
     limit 500
  loop
    perform public.transition_meeting(
      r.id, 'client_verified',
      format('Auto-confirmed after %s days without a response from the client', r.auto_confirm_days),
      p_actor => 'system', p_verified_via => 'auto_confirm'
    );
    n := n + 1;
  end loop;
  return n;
end;
$$;
revoke execute on function public.auto_confirm_meetings() from public, anon, authenticated;

-- ─────────────────────────────────────────────────────────────────────────────
-- RLS
-- ─────────────────────────────────────────────────────────────────────────────
alter table public.billing_rules enable row level security;
alter table public.meetings enable row level security;
alter table public.meeting_evidence enable row level security;
alter table public.meeting_events enable row level security;
alter table public.disputes enable row level security;
alter table public.dispute_comments enable row level security;
alter table public.meeting_transitions enable row level security;

create policy meeting_transitions_select on public.meeting_transitions for select to authenticated using (true);

create policy billing_rules_select on public.billing_rules for select to authenticated using (
  exists (select 1 from public.clients c where c.id = client_id and public.is_agency_member(c.agency_id))
);
create policy billing_rules_insert on public.billing_rules for insert to authenticated with check (
  exists (select 1 from public.clients c where c.id = client_id and public.has_agency_role(c.agency_id, 'admin'))
);

create policy meetings_select on public.meetings for select to authenticated
  using (public.is_agency_member(agency_id) or public.is_client_member(client_id));
create policy meetings_insert on public.meetings for insert to authenticated with check (
  public.is_agency_member(agency_id)
  and state = 'booked'
  and exists (select 1 from public.clients c where c.id = client_id and c.agency_id = meetings.agency_id)
);
-- Agency members may edit details (not state; the guard trigger blocks that).
create policy meetings_update on public.meetings for update to authenticated
  using (public.is_agency_member(agency_id))
  with check (
    public.is_agency_member(agency_id)
    and exists (select 1 from public.clients c where c.id = client_id and c.agency_id = meetings.agency_id)
  );

create policy evidence_select on public.meeting_evidence for select to authenticated using (
  public.is_agency_member(agency_id)
  or (visible_to_client and exists (
        select 1 from public.meetings m where m.id = meeting_id and public.is_client_member(m.client_id)))
);
create policy evidence_insert on public.meeting_evidence for insert to authenticated with check (
  public.is_agency_member(agency_id)
  and exists (select 1 from public.meetings m where m.id = meeting_id and m.agency_id = meeting_evidence.agency_id)
);

create policy meeting_events_select on public.meeting_events for select to authenticated using (
  public.is_agency_member(agency_id)
  or exists (select 1 from public.meetings m where m.id = meeting_id and public.is_client_member(m.client_id))
);

create policy disputes_select on public.disputes for select to authenticated using (
  public.is_agency_member(agency_id)
  or exists (select 1 from public.meetings m where m.id = meeting_id and public.is_client_member(m.client_id))
);

create policy dispute_comments_select on public.dispute_comments for select to authenticated using (
  exists (
    select 1 from public.disputes d join public.meetings m on m.id = d.meeting_id
    where d.id = dispute_id and (public.is_agency_member(m.agency_id) or public.is_client_member(m.client_id))
  )
);
create policy dispute_comments_insert on public.dispute_comments for insert to authenticated with check (
  author_id = auth.uid()
  and exists (
    select 1 from public.disputes d join public.meetings m on m.id = d.meeting_id
    where d.id = dispute_id and d.status = 'open'
      and (
        (author_type = 'agency_user' and public.is_agency_member(m.agency_id))
        or (author_type = 'client_user' and public.is_client_member(m.client_id))
      )
  )
);
