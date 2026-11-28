-- Heldproof 0004: invoices, reports, notifications, email log, verification tokens, storage

create type public.invoice_status as enum ('draft', 'sent', 'paid', 'void');
create type public.report_status as enum ('draft', 'approved', 'sent');

-- ─────────────────────────────────────────────────────────────────────────────
-- Invoices (agency → their client)
-- ─────────────────────────────────────────────────────────────────────────────
create table public.invoices (
  id uuid primary key default gen_random_uuid(),
  agency_id uuid not null references public.agencies (id) on delete cascade,
  client_id uuid not null references public.clients (id) on delete cascade,
  number text not null,
  period_start date not null,
  period_end date not null,
  status public.invoice_status not null default 'draft',
  currency text not null default 'USD',
  subtotal_cents int not null default 0,
  notes text,
  share_token text not null unique default encode(extensions.gen_random_bytes(18), 'hex'),
  pdf_path text,
  sent_at timestamptz,
  paid_at timestamptz,
  voided_at timestamptz,
  void_reason text,
  is_demo boolean not null default false,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (agency_id, number),
  check (period_end >= period_start)
);
create index invoices_client_idx on public.invoices (client_id, period_start desc);
create trigger invoices_updated_at before update on public.invoices
  for each row execute function public.set_updated_at();

alter table public.meetings
  add constraint meetings_invoice_fk foreign key (invoice_id) references public.invoices (id) on delete set null;

create table public.invoice_lines (
  id uuid primary key default gen_random_uuid(),
  invoice_id uuid not null references public.invoices (id) on delete cascade,
  meeting_id uuid references public.meetings (id) on delete set null,
  kind text not null check (kind in ('meeting', 'retainer', 'custom', 'cap_adjustment')),
  description text not null,
  quantity int not null default 1 check (quantity > 0),
  unit_cents int not null,
  amount_cents int not null,
  position int not null default 0
);
create index invoice_lines_invoice_idx on public.invoice_lines (invoice_id, position);

create table public.invoice_counters (
  agency_id uuid not null references public.agencies (id) on delete cascade,
  year int not null,
  last_number int not null default 0,
  primary key (agency_id, year)
);

-- Create an invoice atomically. Amounts are calculated by the app
-- (src/lib/billing/calculate.ts, unit-tested); this function validates that
-- every meeting line is payable and belongs to the client, then marks them invoiced.
create or replace function public.create_invoice(
  p_client_id uuid,
  p_period_start date,
  p_period_end date,
  p_currency text,
  p_lines jsonb,              -- [{kind, meeting_id?, description, quantity, unit_cents, amount_cents}]
  p_excluded jsonb default '[]'::jsonb,  -- [{meeting_id, reason}]
  p_notes text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_agency_id uuid;
  v_prefix text;
  v_year int := extract(year from p_period_end)::int;
  v_seq int;
  v_invoice_id uuid;
  v_line jsonb;
  v_pos int := 0;
  v_subtotal int := 0;
  v_meeting public.meetings;
  v_ex jsonb;
begin
  select c.agency_id, a.invoice_prefix into v_agency_id, v_prefix
    from public.clients c join public.agencies a on a.id = c.agency_id
   where c.id = p_client_id;
  if v_agency_id is null then
    raise exception 'Client not found' using errcode = 'P0002';
  end if;
  if not (public.has_agency_role(v_agency_id, 'admin') or coalesce(auth.jwt() ->> 'role', '') = 'service_role') then
    raise exception 'Only agency owners and admins can create invoices' using errcode = '42501';
  end if;

  insert into public.invoice_counters (agency_id, year, last_number) values (v_agency_id, v_year, 1)
  on conflict (agency_id, year) do update set last_number = public.invoice_counters.last_number + 1
  returning last_number into v_seq;

  insert into public.invoices (agency_id, client_id, number, period_start, period_end, currency, notes, created_by)
  values (v_agency_id, p_client_id, format('%s-%s-%s', v_prefix, v_year, lpad(v_seq::text, 4, '0')),
          p_period_start, p_period_end, p_currency, p_notes, auth.uid())
  returning id into v_invoice_id;

  for v_line in select * from jsonb_array_elements(p_lines) loop
    if v_line ->> 'kind' = 'meeting' then
      select * into v_meeting from public.meetings where id = (v_line ->> 'meeting_id')::uuid for update;
      if v_meeting.id is null or v_meeting.client_id <> p_client_id then
        raise exception 'Meeting % does not belong to this client', v_line ->> 'meeting_id' using errcode = '22023';
      end if;
      if v_meeting.billing_status <> 'payable' then
        raise exception 'Meeting % is not payable (status: %)', v_meeting.id, v_meeting.billing_status using errcode = '22023';
      end if;
      update public.meetings set billing_status = 'invoiced', invoice_id = v_invoice_id where id = v_meeting.id;
      insert into public.meeting_events (meeting_id, agency_id, actor_type, actor_id, action, from_state, to_state, metadata)
      values (v_meeting.id, v_agency_id, case when auth.uid() is null then 'system' else 'agency_user' end, auth.uid(),
              'invoiced', v_meeting.state, v_meeting.state, jsonb_build_object('invoice_id', v_invoice_id));
    end if;
    insert into public.invoice_lines (invoice_id, meeting_id, kind, description, quantity, unit_cents, amount_cents, position)
    values (v_invoice_id, nullif(v_line ->> 'meeting_id', '')::uuid, v_line ->> 'kind', v_line ->> 'description',
            coalesce((v_line ->> 'quantity')::int, 1), (v_line ->> 'unit_cents')::int, (v_line ->> 'amount_cents')::int, v_pos);
    v_subtotal := v_subtotal + (v_line ->> 'amount_cents')::int;
    v_pos := v_pos + 1;
  end loop;

  -- Log excluded meetings (removed from this invoice by the agency, with a reason).
  for v_ex in select * from jsonb_array_elements(coalesce(p_excluded, '[]'::jsonb)) loop
    insert into public.meeting_events (meeting_id, agency_id, actor_type, actor_id, action, note, metadata)
    select m.id, v_agency_id, 'agency_user', auth.uid(), 'excluded_from_invoice', v_ex ->> 'reason',
           jsonb_build_object('invoice_id', v_invoice_id)
      from public.meetings m where m.id = (v_ex ->> 'meeting_id')::uuid and m.client_id = p_client_id;
  end loop;

  update public.invoices set subtotal_cents = v_subtotal where id = v_invoice_id;
  return v_invoice_id;
end;
$$;

create or replace function public.void_invoice(p_invoice_id uuid, p_reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_inv public.invoices;
begin
  select * into v_inv from public.invoices where id = p_invoice_id for update;
  if v_inv.id is null then raise exception 'Invoice not found' using errcode = 'P0002'; end if;
  if not public.has_agency_role(v_inv.agency_id, 'admin') then
    raise exception 'Only agency owners and admins can void invoices' using errcode = '42501';
  end if;
  if v_inv.status = 'void' then return; end if;
  if coalesce(trim(p_reason), '') = '' then raise exception 'A reason is required' using errcode = '22023'; end if;

  update public.invoices set status = 'void', voided_at = now(), void_reason = p_reason where id = v_inv.id;

  insert into public.meeting_events (meeting_id, agency_id, actor_type, actor_id, action, from_state, to_state, note, metadata)
  select m.id, m.agency_id, 'agency_user', auth.uid(), 'invoice_voided', m.state, m.state, p_reason,
         jsonb_build_object('invoice_id', v_inv.id)
    from public.meetings m where m.invoice_id = v_inv.id;

  update public.meetings set billing_status = 'payable', invoice_id = null where invoice_id = v_inv.id;
end;
$$;

-- ─────────────────────────────────────────────────────────────────────────────
-- Weekly reports
-- ─────────────────────────────────────────────────────────────────────────────
create table public.reports (
  id uuid primary key default gen_random_uuid(),
  agency_id uuid not null references public.agencies (id) on delete cascade,
  client_id uuid not null references public.clients (id) on delete cascade,
  period_start date not null,
  period_end date not null,
  status public.report_status not null default 'draft',
  metrics jsonb not null default '{}'::jsonb,
  ai_draft jsonb,
  final_markdown text,
  needs_review boolean not null default false,
  review_reason text,
  ai_model text,
  approved_by uuid references auth.users (id) on delete set null,
  approved_at timestamptz,
  sent_at timestamptz,
  opened_at timestamptz,
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (client_id, period_start)
);
create index reports_agency_period_idx on public.reports (agency_id, period_start desc);
create trigger reports_updated_at before update on public.reports
  for each row execute function public.set_updated_at();

-- ─────────────────────────────────────────────────────────────────────────────
-- Notifications, email log, one-click verification tokens
-- ─────────────────────────────────────────────────────────────────────────────
create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  agency_id uuid references public.agencies (id) on delete cascade,
  type text not null,
  title text not null,
  body text,
  href text,
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index notifications_user_idx on public.notifications (user_id, created_at desc);

create table public.email_log (
  id uuid primary key default gen_random_uuid(),
  agency_id uuid references public.agencies (id) on delete set null,
  to_email text not null,
  template text not null,
  priority int not null default 5,
  status text not null check (status in ('sent', 'queued', 'skipped', 'failed')),
  provider_id text,
  error text,
  payload jsonb,                 -- only for queued emails (needed to resend); cleared after send
  created_at timestamptz not null default now(),
  sent_at timestamptz
);
create index email_log_created_idx on public.email_log (created_at desc);
create index email_log_queued_idx on public.email_log (priority, created_at) where status = 'queued';

create table public.verification_tokens (
  id uuid primary key default gen_random_uuid(),
  token_hash text not null unique,
  meeting_id uuid not null references public.meetings (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  expires_at timestamptz not null default (now() + interval '7 days'),
  used_at timestamptz,
  used_action text,
  used_ip text,
  used_user_agent text,
  created_at timestamptz not null default now()
);
create index verification_tokens_meeting_idx on public.verification_tokens (meeting_id);

create table public.email_preferences (
  user_id uuid primary key references auth.users (id) on delete cascade,
  weekly_digest boolean not null default true,
  report_copies boolean not null default true,
  product_updates boolean not null default true,
  unsubscribe_token text not null unique default encode(extensions.gen_random_bytes(18), 'hex'),
  updated_at timestamptz not null default now()
);

-- ─────────────────────────────────────────────────────────────────────────────
-- RLS
-- ─────────────────────────────────────────────────────────────────────────────
alter table public.invoices enable row level security;
alter table public.invoice_lines enable row level security;
alter table public.invoice_counters enable row level security;     -- no policies on purpose
alter table public.reports enable row level security;
alter table public.notifications enable row level security;
alter table public.email_log enable row level security;            -- no policies on purpose
alter table public.verification_tokens enable row level security;  -- no policies on purpose
alter table public.email_preferences enable row level security;

create policy invoices_select on public.invoices for select to authenticated using (
  public.is_agency_member(agency_id)
  or (status in ('sent', 'paid') and public.is_client_member(client_id))
);
create policy invoices_update on public.invoices for update to authenticated
  using (public.has_agency_role(agency_id, 'admin'))
  with check (public.has_agency_role(agency_id, 'admin'));

create policy invoice_lines_select on public.invoice_lines for select to authenticated using (
  exists (
    select 1 from public.invoices i where i.id = invoice_id
      and (public.is_agency_member(i.agency_id) or (i.status in ('sent', 'paid') and public.is_client_member(i.client_id)))
  )
);

create policy reports_select on public.reports for select to authenticated using (
  public.is_agency_member(agency_id) or (status = 'sent' and public.is_client_member(client_id))
);
create policy reports_update on public.reports for update to authenticated
  using (public.is_agency_member(agency_id))
  with check (public.is_agency_member(agency_id));

create policy notifications_select on public.notifications for select to authenticated
  using (user_id = auth.uid());
create policy notifications_update on public.notifications for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy email_preferences_select on public.email_preferences for select to authenticated
  using (user_id = auth.uid());
create policy email_preferences_upsert on public.email_preferences for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- ─────────────────────────────────────────────────────────────────────────────
-- Storage buckets. Uploads go through the server (after auth checks), so only
-- the public logo bucket needs a read policy; evidence and invoices are private
-- and served with short-lived signed URLs.
-- ─────────────────────────────────────────────────────────────────────────────
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('logos', 'logos', true, 1048576, array['image/png', 'image/jpeg', 'image/svg+xml', 'image/webp']),
  ('evidence', 'evidence', false, 10485760, null),
  ('invoices', 'invoices', false, 10485760, array['application/pdf'])
on conflict (id) do nothing;
