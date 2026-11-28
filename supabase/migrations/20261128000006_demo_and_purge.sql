-- Heldproof 0006: demo data support and controlled purges
-- 1. Demo meetings carry their own (back-dated) audit history, so the automatic
--    "created" audit row is skipped for them.
-- 2. The audit trail stays append-only, except inside two explicit purge
--    functions: removing demo data, and deleting a whole agency (account deletion).

create or replace function public.on_meeting_created()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.is_demo then
    return new;
  end if;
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

create or replace function public.forbid_mutation()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'DELETE' and coalesce(current_setting('heldproof.purge', true), '') = 'on' then
    return old;
  end if;
  raise exception '% is append-only', tg_table_name using errcode = '42501';
end;
$$;

-- Removes every demo row for an agency, in one transaction.
create or replace function public.purge_demo_data(p_agency_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not (public.has_agency_role(p_agency_id, 'admin') or coalesce(auth.jwt() ->> 'role', '') = 'service_role') then
    raise exception 'Only agency owners and admins can remove demo data' using errcode = '42501';
  end if;
  perform set_config('heldproof.purge', 'on', true);
  delete from public.invoices where agency_id = p_agency_id and is_demo;
  delete from public.reports where agency_id = p_agency_id and is_demo;
  delete from public.meetings where agency_id = p_agency_id and is_demo;
  delete from public.events where agency_id = p_agency_id and is_demo;
  delete from public.leads where agency_id = p_agency_id and is_demo;
  delete from public.campaigns where agency_id = p_agency_id and is_demo;
  delete from public.integrations where agency_id = p_agency_id and is_demo;
  delete from public.clients where agency_id = p_agency_id and is_demo;
  perform set_config('heldproof.purge', 'off', true);
end;
$$;

-- Permanently deletes an agency and all its data (owner only).
create or replace function public.delete_agency(p_agency_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not (public.has_agency_role(p_agency_id, 'owner') or coalesce(auth.jwt() ->> 'role', '') = 'service_role') then
    raise exception 'Only the agency owner can delete the workspace' using errcode = '42501';
  end if;
  perform set_config('heldproof.purge', 'on', true);
  delete from public.agencies where id = p_agency_id;
  perform set_config('heldproof.purge', 'off', true);
end;
$$;

revoke execute on function public.purge_demo_data(uuid) from public, anon;
revoke execute on function public.delete_agency(uuid) from public, anon;
grant execute on function public.purge_demo_data(uuid) to authenticated, service_role;
grant execute on function public.delete_agency(uuid) to authenticated, service_role;
