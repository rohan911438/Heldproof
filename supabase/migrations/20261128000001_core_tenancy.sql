-- Heldproof 0001: core tenancy (profiles, agencies, members, clients, invites)
-- Every table has Row Level Security enabled. Privileged writes go through
-- SECURITY DEFINER functions or the server (secret key).

-- ─────────────────────────────────────────────────────────────────────────────
-- Enums
-- ─────────────────────────────────────────────────────────────────────────────
create type public.plan as enum ('free', 'starter', 'growth', 'scale');
create type public.plan_status as enum ('trialing', 'active', 'past_due', 'canceled');
create type public.agency_role as enum ('owner', 'admin', 'member');
create type public.client_role as enum ('viewer', 'approver');
create type public.client_status as enum ('active', 'paused', 'archived');

-- ─────────────────────────────────────────────────────────────────────────────
-- Shared trigger: updated_at
-- ─────────────────────────────────────────────────────────────────────────────
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ─────────────────────────────────────────────────────────────────────────────
-- Profiles (one per auth user; used to show names in timelines)
-- ─────────────────────────────────────────────────────────────────────────────
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null,
  full_name text,
  avatar_url text,
  last_agency_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger profiles_updated_at before update on public.profiles
  for each row execute function public.set_updated_at();

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, email, full_name, avatar_url)
  values (
    new.id,
    coalesce(new.email, ''),
    coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name'),
    new.raw_user_meta_data ->> 'avatar_url'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ─────────────────────────────────────────────────────────────────────────────
-- Agencies (the tenant)
-- ─────────────────────────────────────────────────────────────────────────────
create table public.agencies (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 120),
  slug text not null unique check (slug ~ '^[a-z0-9](?:[a-z0-9-]{1,46}[a-z0-9])$'),
  logo_url text,
  brand_color text not null default '#0f7a52' check (brand_color ~ '^#[0-9a-fA-F]{6}$'),
  timezone text not null default 'UTC',
  invoice_prefix text not null default 'INV' check (char_length(invoice_prefix) between 1 and 12),
  settings jsonb not null default '{}'::jsonb,
  -- Billing (only changeable by the server; see protect_agency_billing)
  plan public.plan not null default 'growth',
  plan_status public.plan_status not null default 'trialing',
  trial_ends_at timestamptz default (now() + interval '14 days'),
  current_period_end timestamptz,
  billing_customer_id text,
  billing_subscription_id text,
  onboarding jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger agencies_updated_at before update on public.agencies
  for each row execute function public.set_updated_at();

create table public.agency_members (
  id uuid primary key default gen_random_uuid(),
  agency_id uuid not null references public.agencies (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  role public.agency_role not null default 'member',
  created_at timestamptz not null default now(),
  unique (agency_id, user_id)
);
create index agency_members_user_idx on public.agency_members (user_id);

-- ─────────────────────────────────────────────────────────────────────────────
-- Clients (the agency's customers) and their portal users
-- ─────────────────────────────────────────────────────────────────────────────
create table public.clients (
  id uuid primary key default gen_random_uuid(),
  agency_id uuid not null references public.agencies (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 120),
  slug text not null check (slug ~ '^[a-z0-9](?:[a-z0-9-]{0,46}[a-z0-9])?$'),
  website text,
  logo_url text,
  status public.client_status not null default 'active',
  auto_confirm_days int not null default 3 check (auto_confirm_days between 1 and 30),
  portal_enabled boolean not null default true,
  report_recipients text[] not null default '{}',
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (agency_id, slug)
);
create index clients_agency_idx on public.clients (agency_id);
create trigger clients_updated_at before update on public.clients
  for each row execute function public.set_updated_at();

create table public.client_members (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.clients (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  role public.client_role not null default 'approver',
  created_at timestamptz not null default now(),
  unique (client_id, user_id)
);
create index client_members_user_idx on public.client_members (user_id);

create table public.invites (
  id uuid primary key default gen_random_uuid(),
  agency_id uuid not null references public.agencies (id) on delete cascade,
  client_id uuid references public.clients (id) on delete cascade,
  email text not null,
  agency_role public.agency_role,
  client_role public.client_role,
  token_hash text not null unique,
  invited_by uuid references auth.users (id) on delete set null,
  expires_at timestamptz not null default (now() + interval '7 days'),
  accepted_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz not null default now(),
  check (
    (client_id is null and agency_role is not null and client_role is null)
    or (client_id is not null and client_role is not null and agency_role is null)
  )
);
create index invites_agency_idx on public.invites (agency_id);

-- ─────────────────────────────────────────────────────────────────────────────
-- Authorization helpers (SECURITY DEFINER so they can be used inside policies
-- without recursive RLS checks)
-- ─────────────────────────────────────────────────────────────────────────────
create or replace function public.is_agency_member(p_agency_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.agency_members m
    where m.agency_id = p_agency_id and m.user_id = auth.uid()
  );
$$;

create or replace function public.has_agency_role(p_agency_id uuid, p_min public.agency_role)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.agency_members m
    where m.agency_id = p_agency_id
      and m.user_id = auth.uid()
      and case p_min
            when 'member' then true
            when 'admin' then m.role in ('owner', 'admin')
            when 'owner' then m.role = 'owner'
          end
  );
$$;

create or replace function public.is_client_member(p_client_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.client_members cm
    where cm.client_id = p_client_id and cm.user_id = auth.uid()
  );
$$;

create or replace function public.is_client_approver(p_client_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.client_members cm
    where cm.client_id = p_client_id and cm.user_id = auth.uid() and cm.role = 'approver'
  );
$$;

-- True if the current request uses the secret (service role) key.
create or replace function public.is_service_role()
returns boolean
language sql
stable
set search_path = ''
as $$
  select coalesce(auth.jwt() ->> 'role', '') = 'service_role'
      or current_user in ('postgres', 'service_role', 'supabase_admin');
$$;

-- Billing fields on agencies can only be changed by the server.
create or replace function public.protect_agency_billing()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if not public.is_service_role() and (
       new.plan is distinct from old.plan
    or new.plan_status is distinct from old.plan_status
    or new.trial_ends_at is distinct from old.trial_ends_at
    or new.current_period_end is distinct from old.current_period_end
    or new.billing_customer_id is distinct from old.billing_customer_id
    or new.billing_subscription_id is distinct from old.billing_subscription_id
  ) then
    raise exception 'Billing fields can only be changed by Heldproof billing.'
      using errcode = '42501';
  end if;
  return new;
end;
$$;
create trigger agencies_protect_billing before update on public.agencies
  for each row execute function public.protect_agency_billing();

-- Create an agency and make the caller its owner, atomically.
create or replace function public.create_agency(p_name text, p_slug text, p_timezone text default 'UTC')
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_agency_id uuid;
begin
  if auth.uid() is null then
    raise exception 'Not signed in' using errcode = '42501';
  end if;
  insert into public.agencies (name, slug, timezone)
  values (trim(p_name), lower(trim(p_slug)), coalesce(nullif(p_timezone, ''), 'UTC'))
  returning id into v_agency_id;

  insert into public.agency_members (agency_id, user_id, role)
  values (v_agency_id, auth.uid(), 'owner');

  update public.profiles set last_agency_id = v_agency_id where id = auth.uid();
  return v_agency_id;
end;
$$;

-- ─────────────────────────────────────────────────────────────────────────────
-- Row Level Security
-- ─────────────────────────────────────────────────────────────────────────────
alter table public.profiles enable row level security;
alter table public.agencies enable row level security;
alter table public.agency_members enable row level security;
alter table public.clients enable row level security;
alter table public.client_members enable row level security;
alter table public.invites enable row level security;

-- profiles: you can see yourself and people who share an agency or client with you.
create policy profiles_select on public.profiles for select to authenticated using (
  id = auth.uid()
  or exists (
    select 1 from public.agency_members me
    join public.agency_members other on other.agency_id = me.agency_id
    where me.user_id = auth.uid() and other.user_id = profiles.id
  )
  or exists (
    select 1 from public.agency_members me
    join public.clients c on c.agency_id = me.agency_id
    join public.client_members cm on cm.client_id = c.id
    where me.user_id = auth.uid() and cm.user_id = profiles.id
  )
);
create policy profiles_update on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

-- agencies: members read; admins update. Creation goes through create_agency().
create policy agencies_select on public.agencies for select to authenticated using (
  public.is_agency_member(id)
  or exists (
    select 1 from public.clients c
    where c.agency_id = agencies.id and public.is_client_member(c.id)
  )
);
create policy agencies_update on public.agencies for update to authenticated
  using (public.has_agency_role(id, 'admin')) with check (public.has_agency_role(id, 'admin'));

-- agency_members: members see the team; admins manage (owner rules enforced in app + below).
create policy agency_members_select on public.agency_members for select to authenticated
  using (public.is_agency_member(agency_id));
create policy agency_members_update on public.agency_members for update to authenticated
  using (public.has_agency_role(agency_id, 'admin') and role <> 'owner')
  with check (public.has_agency_role(agency_id, 'admin') and role <> 'owner');
create policy agency_members_delete on public.agency_members for delete to authenticated
  using ((public.has_agency_role(agency_id, 'admin') and role <> 'owner') or user_id = auth.uid() and role <> 'owner');

-- clients: agency members read; admins write; client users read their own client.
create policy clients_select on public.clients for select to authenticated
  using (public.is_agency_member(agency_id) or public.is_client_member(id));
create policy clients_insert on public.clients for insert to authenticated
  with check (public.has_agency_role(agency_id, 'member'));
create policy clients_update on public.clients for update to authenticated
  using (public.has_agency_role(agency_id, 'member'))
  with check (public.has_agency_role(agency_id, 'member'));
create policy clients_delete on public.clients for delete to authenticated
  using (public.has_agency_role(agency_id, 'admin'));

-- client_members: agency members manage; client users see co-members.
create policy client_members_select on public.client_members for select to authenticated using (
  public.is_client_member(client_id)
  or exists (select 1 from public.clients c where c.id = client_id and public.is_agency_member(c.agency_id))
);
create policy client_members_write on public.client_members for all to authenticated using (
  exists (select 1 from public.clients c where c.id = client_id and public.has_agency_role(c.agency_id, 'member'))
) with check (
  exists (select 1 from public.clients c where c.id = client_id and public.has_agency_role(c.agency_id, 'member'))
);

-- invites: agency members see and revoke; creation/acceptance via the server.
create policy invites_select on public.invites for select to authenticated
  using (public.is_agency_member(agency_id));
create policy invites_update on public.invites for update to authenticated
  using (public.has_agency_role(agency_id, 'member'))
  with check (public.has_agency_role(agency_id, 'member'));
