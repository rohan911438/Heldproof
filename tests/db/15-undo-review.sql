-- Client review undo: same approver, within 10 minutes, not after invoicing.

insert into public.meetings (id, agency_id, client_id, scheduled_for, state, held_at, source) values
  ('00000000-0000-0000-0000-00000000de71', '00000000-0000-0000-0000-00000000aaaa', '00000000-0000-0000-0000-0000000c1a00',
   now() - interval '1 day', 'held', now() - interval '1 day', 'manual');

-- Approver verifies, then undoes.
begin;
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000c1","role":"authenticated"}';
do $$ begin
  perform public.transition_meeting('00000000-0000-0000-0000-00000000de71', 'client_verified');
  perform public.undo_client_review('00000000-0000-0000-0000-00000000de71');
end $$;
commit;
do $$ begin
  if (select state from public.meetings where id = '00000000-0000-0000-0000-00000000de71') <> 'held' then
    raise exception 'U1: undo should return the meeting to held'; end if;
  if (select verified_at from public.meetings where id = '00000000-0000-0000-0000-00000000de71') is not null then
    raise exception 'U1: verified_at should be cleared'; end if;
  if not exists (select 1 from public.meeting_events where meeting_id = '00000000-0000-0000-0000-00000000de71' and metadata ? 'undo') then
    raise exception 'U1: undo must be audited'; end if;
end $$;

-- A viewer cannot undo; an agency user cannot use the client undo.
begin;
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000c1","role":"authenticated"}';
do $$ begin perform public.transition_meeting('00000000-0000-0000-0000-00000000de71', 'client_verified'); end $$;
commit;
begin;
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000c2","role":"authenticated"}';
do $$ begin
  begin
    perform public.undo_client_review('00000000-0000-0000-0000-00000000de71');
    raise exception 'U2: viewer undid a review';
  exception when insufficient_privilege then null;
  end;
end $$;
commit;

-- Window expired: backdate the last event (as superuser) and check undo is refused.
alter table public.meeting_events disable trigger user;
update public.meeting_events set created_at = now() - interval '11 minutes'
 where meeting_id = '00000000-0000-0000-0000-00000000de71' and to_state = 'client_verified';
alter table public.meeting_events enable trigger user;
begin;
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000c1","role":"authenticated"}';
do $$ begin
  begin
    perform public.undo_client_review('00000000-0000-0000-0000-00000000de71');
    raise exception 'U3: undo allowed after the window';
  exception when invalid_parameter_value then null;
  end;
end $$;
commit;
