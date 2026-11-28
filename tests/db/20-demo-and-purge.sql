-- Demo data purge and agency deletion keep the audit trail append-only otherwise.

insert into public.clients (id, agency_id, name, slug, is_demo) values
  ('00000000-0000-0000-0000-0000000dd001', '00000000-0000-0000-0000-00000000aaaa', 'Demo Co', 'demo-co', true);
insert into public.meetings (id, agency_id, client_id, scheduled_for, state, held_at, source, is_demo) values
  ('00000000-0000-0000-0000-0000000dd0e1', '00000000-0000-0000-0000-00000000aaaa', '00000000-0000-0000-0000-0000000dd001',
   now() - interval '2 days', 'held', now() - interval '2 days', 'demo', true);

do $$ begin
  if exists (select 1 from public.meeting_events where meeting_id = '00000000-0000-0000-0000-0000000dd0e1') then
    raise exception 'D1: demo meetings should not get an automatic created row';
  end if;
end $$;
insert into public.meeting_events (meeting_id, agency_id, actor_type, action, to_state, created_at)
values ('00000000-0000-0000-0000-0000000dd0e1', '00000000-0000-0000-0000-00000000aaaa', 'integration', 'created', 'booked', now() - interval '5 days');

-- A non-admin outsider cannot purge
begin;
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000b1","role":"authenticated"}';
do $$ begin
  begin
    perform public.purge_demo_data('00000000-0000-0000-0000-00000000aaaa');
    raise exception 'D2: outsider purged demo data';
  exception when insufficient_privilege then null;
  end;
end $$;
commit;

-- The owner can purge; real data survives
begin;
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated"}';
do $$ begin
  perform public.purge_demo_data('00000000-0000-0000-0000-00000000aaaa');
end $$;
commit;
do $$ begin
  if exists (select 1 from public.clients where is_demo) then raise exception 'D3: demo clients remain'; end if;
  if not exists (select 1 from public.clients where id = '00000000-0000-0000-0000-0000000c1a00') then
    raise exception 'D3: real client was deleted'; end if;
  begin
    delete from public.meeting_events where meeting_id = '00000000-0000-0000-0000-0000000000e1';
    raise exception 'D4: audit rows must not be deletable outside a purge';
  exception when insufficient_privilege then null;
  end;
end $$;

-- Only the owner can delete the agency, and it removes everything
begin;
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated"}';
do $$ begin
  perform public.delete_agency('00000000-0000-0000-0000-00000000aaaa');
end $$;
commit;
do $$ begin
  if exists (select 1 from public.agencies where id = '00000000-0000-0000-0000-00000000aaaa') then
    raise exception 'D5: agency should be deleted'; end if;
  if exists (select 1 from public.meeting_events where agency_id = '00000000-0000-0000-0000-00000000aaaa') then
    raise exception 'D5: audit rows should be gone with the agency'; end if;
end $$;

select 'demo and purge tests passed' as result;
