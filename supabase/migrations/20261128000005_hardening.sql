-- Heldproof 0005: function privileges
-- Anonymous visitors must not call privileged functions. Signed-in users may
-- call the RPCs (each one re-checks authorization internally).

revoke execute on all functions in schema public from public, anon;

grant execute on function public.is_agency_member(uuid) to authenticated;
grant execute on function public.has_agency_role(uuid, public.agency_role) to authenticated;
grant execute on function public.is_client_member(uuid) to authenticated;
grant execute on function public.is_client_approver(uuid) to authenticated;
grant execute on function public.is_service_role() to authenticated;
grant execute on function public.create_agency(text, text, text) to authenticated;
grant execute on function public.transition_meeting(uuid, public.meeting_state, text, public.not_qualified_reason, timestamptz, timestamptz, text, uuid, text, jsonb) to authenticated;
grant execute on function public.create_invoice(uuid, date, date, text, jsonb, jsonb, text) to authenticated;
grant execute on function public.void_invoice(uuid, text) to authenticated;
grant execute on function public.current_billing_rule(uuid, date) to authenticated;
grant execute on function public.compute_billing_status(public.meeting_state, public.billing_model, public.billing_status) to authenticated;

-- The server (service role) can call everything, including cron functions.
grant execute on all functions in schema public to service_role;

-- Future functions are not executable by anon unless granted explicitly.
alter default privileges in schema public revoke execute on functions from public, anon;
