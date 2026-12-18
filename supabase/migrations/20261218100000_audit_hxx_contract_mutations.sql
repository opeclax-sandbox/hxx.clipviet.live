-- Audit inserts share the contract mutation's transaction, including on failure.
create function private.hxx_audit_contract_mutation()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  event_type text;
  previous_status text;
  event_details jsonb := '{}'::jsonb;
begin
  if tg_op = 'INSERT' then
    event_type := 'created';
  else
    previous_status := old.status;
    if new.status is distinct from old.status then
      event_type := 'status_changed';
    elsif new.status = 'awaiting_signatures' and new.signature_status_source = 'admin_reported' then
      event_type := 'signature_status_reported';
      event_details := jsonb_build_object('signature_status', new.signature_status, 'source', new.signature_status_source);
    else
      event_type := 'updated';
    end if;
  end if;

  insert into public.hxx_contract_audit_events
    (contract_id, actor_id, event_type, from_status, to_status, contract_version, details)
  values
    (new.id, new.updated_by, event_type, previous_status, new.status, new.version, event_details);
  return new;
end;
$$;

revoke execute on function private.hxx_audit_contract_mutation() from public, anon, authenticated;

create trigger hxx_contracts_audit_insert
after insert on public.hxx_contracts
for each row execute function private.hxx_audit_contract_mutation();

-- The API bumps the version for each mutation. Ignore non-versioned housekeeping
-- such as foreign keys clearing deleted user references.
create trigger hxx_contracts_audit_update
after update on public.hxx_contracts
for each row when (old.version is distinct from new.version)
execute function private.hxx_audit_contract_mutation();
