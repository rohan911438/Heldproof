-- Heldproof 0008: integration settings + review queue for ambiguous matches.

alter table public.integrations
  add column if not exists settings jsonb not null default '{}'::jsonb;  -- { defaultClientId?: uuid }

comment on column public.integrations.settings is
  'Non-secret settings, e.g. {"defaultClientId": "..."} used when a booking has no mapped campaign.';

-- Items the pipeline could not resolve on its own (ambiguous held signal, booking without a client).
create table if not exists public.integration_review_items (
  id uuid primary key default gen_random_uuid(),
  agency_id uuid not null references public.agencies (id) on delete cascade,
  integration_id uuid references public.integrations (id) on delete cascade,
  kind text not null check (kind in ('ambiguous_held', 'unmatched_held', 'no_client')),
  title text not null,
  details jsonb not null default '{}'::jsonb,     -- normalized event (no secrets) + candidate meeting ids
  status text not null default 'open' check (status in ('open', 'resolved', 'dismissed')),
  resolved_meeting_id uuid references public.meetings (id) on delete set null,
  resolved_by uuid references auth.users (id) on delete set null,
  resolved_at timestamptz,
  dedupe_key text,
  created_at timestamptz not null default now()
);
create index if not exists integration_review_items_agency_idx
  on public.integration_review_items (agency_id, status, created_at desc);
create unique index if not exists integration_review_items_dedupe_uidx
  on public.integration_review_items (agency_id, dedupe_key) where dedupe_key is not null;

alter table public.integration_review_items enable row level security;

drop policy if exists integration_review_items_select on public.integration_review_items;
create policy integration_review_items_select on public.integration_review_items for select to authenticated
  using (public.is_agency_member(agency_id));

-- Writes go through server actions using the service role after role checks.
