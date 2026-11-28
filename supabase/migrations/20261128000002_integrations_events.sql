-- Heldproof 0002: integrations, campaigns, leads, events, delivery logs

create type public.integration_provider as enum (
  'smartlead', 'instantly', 'heyreach', 'emailbison',
  'calcom', 'calendly', 'fathom', 'fireflies', 'manual', 'demo'
);
create type public.integration_status as enum ('connected', 'syncing', 'error', 'disconnected');
create type public.event_type as enum (
  'sent', 'opened', 'clicked', 'replied', 'positive_reply', 'negative_reply',
  'bounced', 'unsubscribed', 'meeting_booked', 'meeting_rescheduled',
  'meeting_cancelled', 'meeting_held'
);

-- ─────────────────────────────────────────────────────────────────────────────
create table public.integrations (
  id uuid primary key default gen_random_uuid(),
  agency_id uuid not null references public.agencies (id) on delete cascade,
  provider public.integration_provider not null,
  label text not null,
  status public.integration_status not null default 'connected',
  credentials_hint text,               -- e.g. "••••a1b2" (never the secret)
  webhook_token text not null unique default encode(extensions.gen_random_bytes(18), 'hex'),
  last_synced_at timestamptz,
  last_error text,
  consecutive_failures int not null default 0,
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index integrations_agency_idx on public.integrations (agency_id);
create trigger integrations_updated_at before update on public.integrations
  for each row execute function public.set_updated_at();

-- Secrets live in their own table with RLS on and NO policies:
-- only the server (secret key) can read or write them.
create table public.integration_secrets (
  integration_id uuid primary key references public.integrations (id) on delete cascade,
  credentials_encrypted text,          -- AES-GCM, encrypted in the app
  webhook_secret text,
  updated_at timestamptz not null default now()
);

create table public.campaigns (
  id uuid primary key default gen_random_uuid(),
  agency_id uuid not null references public.agencies (id) on delete cascade,
  client_id uuid references public.clients (id) on delete set null,
  integration_id uuid not null references public.integrations (id) on delete cascade,
  external_id text not null,
  name text not null,
  status text,
  stats jsonb not null default '{}'::jsonb,
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (integration_id, external_id)
);
create index campaigns_agency_idx on public.campaigns (agency_id);
create index campaigns_client_idx on public.campaigns (client_id);
create trigger campaigns_updated_at before update on public.campaigns
  for each row execute function public.set_updated_at();

create table public.leads (
  id uuid primary key default gen_random_uuid(),
  agency_id uuid not null references public.agencies (id) on delete cascade,
  client_id uuid references public.clients (id) on delete set null,
  email text not null,
  full_name text,
  title text,
  company text,
  company_domain text,
  linkedin_url text,
  external_ids jsonb not null default '{}'::jsonb,
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index leads_agency_email_uidx on public.leads (agency_id, lower(email));
create index leads_client_idx on public.leads (client_id);
create trigger leads_updated_at before update on public.leads
  for each row execute function public.set_updated_at();

create table public.events (
  id uuid primary key default gen_random_uuid(),
  agency_id uuid not null references public.agencies (id) on delete cascade,
  client_id uuid references public.clients (id) on delete set null,
  campaign_id uuid references public.campaigns (id) on delete set null,
  lead_id uuid references public.leads (id) on delete set null,
  type public.event_type not null,
  occurred_at timestamptz not null,
  provider public.integration_provider not null,
  provider_event_id text not null,
  raw jsonb,
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  -- Idempotency: the same provider event can never be stored twice.
  unique (provider, provider_event_id)
);
create index events_agency_time_idx on public.events (agency_id, occurred_at desc);
create index events_client_time_idx on public.events (client_id, occurred_at desc);
create index events_campaign_idx on public.events (campaign_id);

create table public.webhook_deliveries (
  id uuid primary key default gen_random_uuid(),
  agency_id uuid references public.agencies (id) on delete cascade,
  integration_id uuid references public.integrations (id) on delete cascade,
  provider public.integration_provider not null,
  provider_event_id text,
  status text not null default 'received' check (status in ('received', 'processed', 'duplicate', 'failed', 'rejected')),
  error text,
  attempts int not null default 1,
  payload jsonb,
  received_at timestamptz not null default now(),
  processed_at timestamptz
);
create index webhook_deliveries_integration_idx on public.webhook_deliveries (integration_id, received_at desc);

create table public.job_runs (
  id uuid primary key default gen_random_uuid(),
  job text not null,
  status text not null default 'running' check (status in ('running', 'ok', 'failed')),
  details jsonb not null default '{}'::jsonb,
  started_at timestamptz not null default now(),
  finished_at timestamptz
);
create index job_runs_job_idx on public.job_runs (job, started_at desc);

-- ─────────────────────────────────────────────────────────────────────────────
-- RLS
-- ─────────────────────────────────────────────────────────────────────────────
alter table public.integrations enable row level security;
alter table public.integration_secrets enable row level security;  -- no policies on purpose
alter table public.campaigns enable row level security;
alter table public.leads enable row level security;
alter table public.events enable row level security;
alter table public.webhook_deliveries enable row level security;
alter table public.job_runs enable row level security;             -- no policies on purpose

create policy integrations_select on public.integrations for select to authenticated
  using (public.is_agency_member(agency_id));
create policy integrations_update on public.integrations for update to authenticated
  using (public.has_agency_role(agency_id, 'admin'))
  with check (public.has_agency_role(agency_id, 'admin'));
create policy integrations_delete on public.integrations for delete to authenticated
  using (public.has_agency_role(agency_id, 'admin'));

create policy campaigns_select on public.campaigns for select to authenticated
  using (public.is_agency_member(agency_id));
create policy campaigns_update on public.campaigns for update to authenticated
  using (public.is_agency_member(agency_id))
  with check (
    public.is_agency_member(agency_id)
    and (client_id is null or exists (
      select 1 from public.clients c where c.id = client_id and c.agency_id = campaigns.agency_id))
  );

create policy leads_select on public.leads for select to authenticated using (
  public.is_agency_member(agency_id) or (client_id is not null and public.is_client_member(client_id))
);
create policy leads_write on public.leads for all to authenticated
  using (public.is_agency_member(agency_id))
  with check (public.is_agency_member(agency_id));

create policy events_select on public.events for select to authenticated
  using (public.is_agency_member(agency_id));

create policy webhook_deliveries_select on public.webhook_deliveries for select to authenticated
  using (agency_id is not null and public.is_agency_member(agency_id));
