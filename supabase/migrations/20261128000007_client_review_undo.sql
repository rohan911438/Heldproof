-- 0007: Let a client undo their own review (qualified / not qualified) within 10 minutes.
-- The normal state machine has no client_verified/not_qualified → held edge, so this is a
-- narrow, audited exception: only the same person, only within 10 minutes, only if the
-- meeting hasn't been invoiced since.

create or replace function public.undo_client_review(p_meeting_id uuid, p_actor_id uuid default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  m public.meetings;
  v_is_service boolean := coalesce(auth.jwt() ->> 'role', '') = 'service_role';
  v_actor uuid := case when v_is_service then p_actor_id else auth.uid() end;
  v_last public.meeting_events;
  v_rule record;
  v_billing public.billing_status;
begin
  if v_actor is null then
    raise exception 'Not signed in' using errcode = '42501';
  end if;

  select * into m from public.meetings where id = p_meeting_id for update;
  if not found then
    raise exception 'Meeting not found' using errcode = 'P0002';
  end if;
  if not v_is_service and not public.is_client_approver(m.client_id) then
    raise exception 'You do not have permission to change this meeting' using errcode = '42501';
  end if;
  if m.state not in ('client_verified', 'not_qualified') then
    raise exception 'This review can no longer be undone' using errcode = '22023';
  end if;
  if m.billing_status in ('invoiced', 'paid') then
    raise exception 'This meeting is already on an invoice' using errcode = '22023';
  end if;

  select * into v_last from public.meeting_events
   where meeting_id = m.id and action = 'transition'
   order by created_at desc, id desc limit 1;
  if v_last.id is null
     or v_last.to_state is distinct from m.state
     or v_last.actor_id is distinct from v_actor
     or v_last.created_at < now() - interval '10 minutes' then
    raise exception 'The undo window has passed' using errcode = '22023';
  end if;

  perform set_config('heldproof.transition', 'on', true);

  v_rule := public.current_billing_rule(m.client_id, (m.scheduled_for at time zone 'UTC')::date);
  v_billing := public.compute_billing_status('held', v_rule.model, m.billing_status);

  update public.meetings set
    state = 'held',
    verified_at = null,
    verified_by = null,
    verified_via = null,
    not_qualified_reason = null,
    not_qualified_note = null,
    billing_status = v_billing,
    amount_cents = case when v_billing = 'payable' then v_rule.price_per_meeting_cents else null end
  where id = m.id;

  insert into public.meeting_events (meeting_id, agency_id, actor_type, actor_id, action, from_state, to_state, note, metadata)
  values (m.id, m.agency_id, 'client_user', v_actor, 'transition', m.state, 'held', 'Review undone by the client',
          jsonb_build_object('undo', true, 'billing_status', v_billing));

  perform set_config('heldproof.transition', 'off', true);
  return jsonb_build_object('meeting_id', m.id, 'from_state', m.state, 'to_state', 'held');
end;
$$;

revoke execute on function public.undo_client_review(uuid, uuid) from public, anon;
grant execute on function public.undo_client_review(uuid, uuid) to authenticated, service_role;
