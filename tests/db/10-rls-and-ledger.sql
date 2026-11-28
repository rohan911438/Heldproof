-- Database tests: tenant isolation (RLS), the meeting ledger, billing and invoices.
-- Each block raises an exception on failure (ON_ERROR_STOP aborts the run).

-- ── Fixtures (as postgres) ──────────────────────────────────────────────────
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000a1', 'owner-a@test.dev'),
  ('00000000-0000-0000-0000-0000000000b1', 'owner-b@test.dev'),
  ('00000000-0000-0000-0000-0000000000c1', 'approver@client-a.dev'),
  ('00000000-0000-0000-0000-0000000000c2', 'viewer@client-a.dev'),
  ('00000000-0000-0000-0000-0000000000d1', 'new@test.dev');

insert into public.agencies (id, name, slug) values
  ('00000000-0000-0000-0000-00000000aaaa', 'Agency A', 'agency-a'),
  ('00000000-0000-0000-0000-00000000bbbb', 'Agency B', 'agency-b');
insert into public.agency_members (agency_id, user_id, role) values
  ('00000000-0000-0000-0000-00000000aaaa', '00000000-0000-0000-0000-0000000000a1', 'owner'),
  ('00000000-0000-0000-0000-00000000bbbb', '00000000-0000-0000-0000-0000000000b1', 'owner');
insert into public.clients (id, agency_id, name, slug) values
  ('00000000-0000-0000-0000-0000000c1a00', '00000000-0000-0000-0000-00000000aaaa', 'Acme', 'acme'),
  ('00000000-0000-0000-0000-0000000c1b00', '00000000-0000-0000-0000-00000000bbbb', 'Globex', 'globex');
insert into public.client_members (client_id, user_id, role) values
  ('00000000-0000-0000-0000-0000000c1a00', '00000000-0000-0000-0000-0000000000c1', 'approver'),
  ('00000000-0000-0000-0000-0000000c1a00', '00000000-0000-0000-0000-0000000000c2', 'viewer');
insert into public.billing_rules (client_id, model, price_per_meeting_cents, currency, effective_from) values
  ('00000000-0000-0000-0000-0000000c1a00', 'per_qualified', 40000, 'USD', '2020-01-01'),
  ('00000000-0000-0000-0000-0000000c1b00', 'per_held', 25000, 'USD', '2020-01-01');
insert into public.meetings (id, agency_id, client_id, scheduled_for, source) values
  ('00000000-0000-0000-0000-0000000000e1', '00000000-0000-0000-0000-00000000aaaa', '00000000-0000-0000-0000-0000000c1a00', now() - interval '1 day', 'manual'),
  ('00000000-0000-0000-0000-0000000000e2', '00000000-0000-0000-0000-00000000aaaa', '00000000-0000-0000-0000-0000000c1a00', now() - interval '1 day', 'manual'),
  ('00000000-0000-0000-0000-0000000000e3', '00000000-0000-0000-0000-00000000aaaa', '00000000-0000-0000-0000-0000000c1a00', now() - interval '1 day', 'manual'),
  ('00000000-0000-0000-0000-0000000000eb', '00000000-0000-0000-0000-00000000bbbb', '00000000-0000-0000-0000-0000000c1b00', now() - interval '1 day', 'manual');
insert into public.integrations (id, agency_id, provider, label) values
  ('00000000-0000-0000-0000-00000000f0a1', '00000000-0000-0000-0000-00000000aaaa', 'smartlead', 'Smartlead');
insert into public.integration_secrets (integration_id, credentials_encrypted) values
  ('00000000-0000-0000-0000-00000000f0a1', 'encrypted-blob');

-- ── 1. Agency A owner sees only Agency A data ───────────────────────────────
begin;
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated"}';
do $$ begin
  if (select count(*) from public.agencies) <> 1 then raise exception 'T1: owner A should see 1 agency'; end if;
  if (select count(*) from public.clients) <> 1 then raise exception 'T1: owner A should see 1 client'; end if;
  if (select count(*) from public.meetings) <> 3 then raise exception 'T1: owner A should see 3 meetings'; end if;
  if exists (select 1 from public.meetings where agency_id = '00000000-0000-0000-0000-00000000bbbb') then
    raise exception 'T1: owner A can see agency B meetings'; end if;
  if (select count(*) from public.integration_secrets) <> 0 then raise exception 'T1: secrets must be invisible'; end if;
  if (select count(*) from public.integrations) <> 1 then raise exception 'T1: owner A should see its integration'; end if;
end $$;
commit;

-- ── 2. Agency B cannot touch Agency A meetings ──────────────────────────────
begin;
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000b1","role":"authenticated"}';
do $$ begin
  begin
    perform public.transition_meeting('00000000-0000-0000-0000-0000000000e1', 'held');
    raise exception 'T2: agency B transitioned agency A meeting';
  exception when insufficient_privilege then null;
  end;
  update public.meetings set title = 'hacked' where id = '00000000-0000-0000-0000-0000000000e1';
end $$;
commit;
do $$ begin
  if (select title from public.meetings where id = '00000000-0000-0000-0000-0000000000e1') is not null then
    raise exception 'T2: agency B updated agency A meeting'; end if;
end $$;

-- ── 3. Ledger rules as agency owner ─────────────────────────────────────────
begin;
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated"}';
do $$ begin
  -- illegal jump
  begin
    perform public.transition_meeting('00000000-0000-0000-0000-0000000000e1', 'client_verified');
    raise exception 'T3: booked → client_verified must be invalid';
  exception when invalid_parameter_value then null;
  end;
  -- direct state update is blocked
  begin
    update public.meetings set state = 'held' where id = '00000000-0000-0000-0000-0000000000e1';
    raise exception 'T3: direct state update must be blocked';
  exception when insufficient_privilege then null;
  end;
  -- legal: booked → held
  perform public.transition_meeting('00000000-0000-0000-0000-0000000000e1', 'held', 'Recording attached');
  if (select state from public.meetings where id = '00000000-0000-0000-0000-0000000000e1') <> 'held' then
    raise exception 'T3: meeting should be held'; end if;
  if (select count(*) from public.meeting_events where meeting_id = '00000000-0000-0000-0000-0000000000e1') <> 2 then
    raise exception 'T3: expected created + transition audit rows'; end if;
  -- agency cannot verify on the client's behalf
  begin
    perform public.transition_meeting('00000000-0000-0000-0000-0000000000e1', 'client_verified');
    raise exception 'T3: agency must not be able to verify';
  exception when insufficient_privilege then null;
  end;
  -- cancelled needs a reason
  begin
    perform public.transition_meeting('00000000-0000-0000-0000-0000000000e2', 'cancelled');
    raise exception 'T3: cancel without reason must fail';
  exception when invalid_parameter_value then null;
  end;
  -- plan fields are protected
  begin
    update public.agencies set plan = 'scale' where id = '00000000-0000-0000-0000-00000000aaaa';
    raise exception 'T3: plan must not be user-editable';
  exception when insufficient_privilege then null;
  end;
  -- reschedule creates a linked meeting
  perform public.transition_meeting('00000000-0000-0000-0000-0000000000e2', 'rescheduled', p_new_scheduled_for => now() + interval '3 days');
  if not exists (select 1 from public.meetings where rescheduled_from = '00000000-0000-0000-0000-0000000000e2' and state = 'booked') then
    raise exception 'T3: reschedule should create a linked booked meeting'; end if;
  -- m3 → held, for the dispute test
  perform public.transition_meeting('00000000-0000-0000-0000-0000000000e3', 'held');
end $$;
commit;

-- ── 4. Client viewer cannot verify; client approver can ─────────────────────
begin;
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000c2","role":"authenticated"}';
do $$ begin
  begin
    perform public.transition_meeting('00000000-0000-0000-0000-0000000000e1', 'client_verified');
    raise exception 'T4: viewer must not verify';
  exception when insufficient_privilege then null;
  end;
end $$;
commit;

begin;
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000c1","role":"authenticated"}';
do $$ begin
  if (select count(*) from public.clients) <> 1 then raise exception 'T4: approver should see only their client'; end if;
  if (select count(*) from public.campaigns) <> 0 then raise exception 'T4: client must not see campaigns'; end if;
  if (select count(*) from public.integrations) <> 0 then raise exception 'T4: client must not see integrations'; end if;
  if (select count(*) from public.agencies) <> 1 then raise exception 'T4: client should see its agency branding'; end if;
  -- not_qualified requires a reason
  begin
    perform public.transition_meeting('00000000-0000-0000-0000-0000000000e1', 'not_qualified');
    raise exception 'T4: not_qualified without reason must fail';
  exception when invalid_parameter_value then null;
  end;
  perform public.transition_meeting('00000000-0000-0000-0000-0000000000e1', 'client_verified');
  if (select billing_status from public.meetings where id = '00000000-0000-0000-0000-0000000000e1') <> 'payable' then
    raise exception 'T4: per_qualified meeting should be payable after verification'; end if;
  if (select amount_cents from public.meetings where id = '00000000-0000-0000-0000-0000000000e1') <> 40000 then
    raise exception 'T4: amount should come from the billing rule'; end if;
  -- client opens a dispute on m3
  perform public.transition_meeting('00000000-0000-0000-0000-0000000000e3', 'disputed', 'This person had already churned');
  if not exists (select 1 from public.disputes where meeting_id = '00000000-0000-0000-0000-0000000000e3' and status = 'open') then
    raise exception 'T4: dispute should be open'; end if;
end $$;
commit;

-- ── 5. Agency resolves the dispute ──────────────────────────────────────────
begin;
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated"}';
do $$ begin
  perform public.transition_meeting('00000000-0000-0000-0000-0000000000e3', 'not_qualified', 'Agreed with client', p_reason => 'existing_customer');
  if exists (select 1 from public.disputes where meeting_id = '00000000-0000-0000-0000-0000000000e3' and status = 'open') then
    raise exception 'T5: dispute should be resolved'; end if;
end $$;
commit;

-- ── 6. Audit trail is append-only, even for postgres ────────────────────────
do $$ begin
  begin
    update public.meeting_events set note = 'tampered';
    raise exception 'T6: meeting_events must be append-only';
  exception when insufficient_privilege then null;
  end;
end $$;

-- ── 7. Auto-confirm (system) ────────────────────────────────────────────────
insert into public.meetings (id, agency_id, client_id, state, scheduled_for, held_at, source) values
  ('00000000-0000-0000-0000-0000000000e4', '00000000-0000-0000-0000-00000000aaaa', '00000000-0000-0000-0000-0000000c1a00',
   'held', now() - interval '6 days', now() - interval '6 days', 'manual');
do $$ begin
  perform public.auto_confirm_meetings();
  if (select verified_via from public.meetings where id = '00000000-0000-0000-0000-0000000000e4') <> 'auto_confirm' then
    raise exception 'T7: stale held meeting should be auto-confirmed'; end if;
end $$;

-- ── 8. Invoices ─────────────────────────────────────────────────────────────
begin;
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated"}';
do $$
declare v_id uuid;
begin
  v_id := public.create_invoice(
    '00000000-0000-0000-0000-0000000c1a00', date_trunc('month', now())::date, (date_trunc('month', now()) + interval '1 month - 1 day')::date, 'USD',
    '[{"kind":"meeting","meeting_id":"00000000-0000-0000-0000-0000000000e1","description":"Meeting","unit_cents":40000,"amount_cents":40000}]'::jsonb
  );
  if (select subtotal_cents from public.invoices where id = v_id) <> 40000 then raise exception 'T8: subtotal'; end if;
  if (select number from public.invoices where id = v_id) not like 'INV-%-0001' then raise exception 'T8: numbering'; end if;
  if (select billing_status from public.meetings where id = '00000000-0000-0000-0000-0000000000e1') <> 'invoiced' then
    raise exception 'T8: meeting should be invoiced'; end if;
  begin
    perform public.create_invoice(
      '00000000-0000-0000-0000-0000000c1a00', current_date, current_date, 'USD',
      '[{"kind":"meeting","meeting_id":"00000000-0000-0000-0000-0000000000e1","description":"Meeting","unit_cents":40000,"amount_cents":40000}]'::jsonb);
    raise exception 'T8: double-invoicing must fail';
  exception when invalid_parameter_value then null;
  end;
  perform public.void_invoice(v_id, 'Wrong period');
  if (select billing_status from public.meetings where id = '00000000-0000-0000-0000-0000000000e1') <> 'payable' then
    raise exception 'T8: voiding should return meetings to payable'; end if;
end $$;
commit;

-- Client cannot see draft/void invoices
begin;
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000c1","role":"authenticated"}';
do $$ begin
  if (select count(*) from public.invoices) <> 0 then raise exception 'T8: client must not see void invoices'; end if;
end $$;
commit;

-- ── 9. create_agency makes the caller owner; anon cannot call it ────────────
begin;
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000d1","role":"authenticated"}';
do $$
declare v_id uuid;
begin
  v_id := public.create_agency('New Agency', 'new-agency', 'Asia/Kolkata');
  if (select role from public.agency_members where agency_id = v_id and user_id = auth.uid()) <> 'owner' then
    raise exception 'T9: creator should be owner'; end if;
  if (select plan_status from public.agencies where id = v_id) <> 'trialing' then
    raise exception 'T9: new agency should be on trial'; end if;
end $$;
commit;

begin;
set local role anon;
do $$ begin
  begin
    perform public.create_agency('Anon', 'anon-agency');
    raise exception 'T9: anon must not create agencies';
  exception when insufficient_privilege then null;
  end;
end $$;
commit;

select 'all database tests passed' as result;
