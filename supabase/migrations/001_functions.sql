-- =============================================================================
-- 001_functions.sql
--
-- Hand-written SQL: functions, triggers and the JWT hook. Drizzle Kit does not
-- generate any of this. Applied by `pnpm db:sql`, which runs every file in
-- this directory in filename order and is safe to re-run.
--
-- Run order: pnpm db:push (tables)  ->  pnpm db:sql (this)  ->  pnpm db:seed
-- =============================================================================


-- -----------------------------------------------------------------------------
-- updated_at maintenance
-- -----------------------------------------------------------------------------

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

do $$
declare
  t text;
begin
  for t in
    select unnest(array[
      'organizations','regions','users','customers','sites','assets',
      'service_types','vehicles','routes','work_orders','service_reports'
    ])
  loop
    execute format('drop trigger if exists set_updated_at on public.%I', t);
    execute format(
      'create trigger set_updated_at before update on public.%I
       for each row execute function public.set_updated_at()', t);
  end loop;
end;
$$;


-- -----------------------------------------------------------------------------
-- Ticket numbering
--
-- The only source of a ticket number anywhere in the system. Format is
--   {invoice_prefix}-{YYYY}-{000000}    e.g. MD-2026-000147
--
-- The year comes from the region's own timezone, not UTC: a ticket signed at
-- 8pm on December 31 in Maryland is a December ticket and must not carry next
-- year's number.
--
-- Concurrency: the INSERT ... ON CONFLICT DO UPDATE takes a row lock on the
-- counter, so parallel callers queue behind each other and every number is
-- handed out exactly once, with no gaps.
-- -----------------------------------------------------------------------------

create or replace function public.allocate_ticket_no(p_region_id uuid)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_prefix   text;
  v_timezone text;
  v_year     integer;
  v_next     integer;
begin
  select invoice_prefix, timezone
    into v_prefix, v_timezone
    from public.regions
   where id = p_region_id;

  if v_prefix is null then
    raise exception 'allocate_ticket_no: unknown region %', p_region_id
      using errcode = 'foreign_key_violation';
  end if;

  v_year := extract(year from (now() at time zone v_timezone))::integer;

  insert into public.ticket_counters (region_id, year, last_no)
       values (p_region_id, v_year, 1)
  on conflict (region_id, year)
       do update set last_no = public.ticket_counters.last_no + 1
    returning last_no into v_next;

  return format('%s-%s-%s', v_prefix, v_year, lpad(v_next::text, 6, '0'));
end;
$$;

revoke all on function public.allocate_ticket_no(uuid) from public, anon, authenticated;
comment on function public.allocate_ticket_no(uuid) is
  'Allocates the next service ticket number for a region. Server-side only.';


-- -----------------------------------------------------------------------------
-- Custom Access Token Hook
--
-- Copies role, organization and app user id from public.users into the JWT so
-- RLS can read them without ever querying a table inside a policy.
--
--   ==> THIS MUST BE REGISTERED BY HAND, ONCE, IN THE SUPABASE DASHBOARD:
--       Authentication > Hooks > Customize Access Token (JWT) Claims
--       Choose "Postgres" and select public.custom_access_token_hook
--
-- Until that is done every policy below sees a null role and denies access to
-- everything. Applying this file is not enough on its own.
--
-- A deactivated user gets no role claim, which is what locks them out.
-- -----------------------------------------------------------------------------

create or replace function public.custom_access_token_hook(event jsonb)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_claims jsonb;
  v_meta   jsonb;
  v_id     uuid;
  v_org    uuid;
  v_role   text;
  v_active boolean;
begin
  select u.id, u.organization_id, u.role::text, u.active
    into v_id, v_org, v_role, v_active
    from public.users u
   where u.auth_user_id = (event->>'user_id')::uuid;

  v_claims := coalesce(event->'claims', '{}'::jsonb);
  v_meta   := coalesce(v_claims->'app_metadata', '{}'::jsonb);

  if v_id is null or v_active is not true then
    v_meta := v_meta - 'role' - 'organization_id' - 'app_user_id';
    v_meta := jsonb_set(v_meta, '{deactivated}', 'true'::jsonb, true);
  else
    v_meta := v_meta - 'deactivated';
    v_meta := jsonb_set(v_meta, '{role}',            to_jsonb(v_role), true);
    v_meta := jsonb_set(v_meta, '{organization_id}', to_jsonb(v_org),  true);
    v_meta := jsonb_set(v_meta, '{app_user_id}',     to_jsonb(v_id),   true);
  end if;

  v_claims := jsonb_set(v_claims, '{app_metadata}', v_meta, true);
  return jsonb_set(event, '{claims}', v_claims, true);
end;
$$;

grant usage on schema public to supabase_auth_admin;
grant execute on function public.custom_access_token_hook(jsonb) to supabase_auth_admin;
revoke execute on function public.custom_access_token_hook(jsonb) from authenticated, anon, public;
grant select on public.users to supabase_auth_admin;

-- The hook runs as supabase_auth_admin, which must bypass RLS on users to
-- read the row it is building claims from.
drop policy if exists auth_admin_reads_users on public.users;
create policy auth_admin_reads_users on public.users
  as permissive for select to supabase_auth_admin using (true);


-- -----------------------------------------------------------------------------
-- Claim readers
--
-- Policies call these instead of reading the JWT inline, so the shape of the
-- claim is defined once. None of them touch a table: a policy that re-reads
-- the role from public.users would let a compromised row escalate itself.
-- -----------------------------------------------------------------------------

create or replace function public.jwt_role()
returns text language sql stable
as $$ select nullif(auth.jwt() -> 'app_metadata' ->> 'role', '') $$;

create or replace function public.jwt_org()
returns uuid language sql stable
as $$ select nullif(auth.jwt() -> 'app_metadata' ->> 'organization_id', '')::uuid $$;

create or replace function public.jwt_app_user()
returns uuid language sql stable
as $$ select nullif(auth.jwt() -> 'app_metadata' ->> 'app_user_id', '')::uuid $$;

create or replace function public.is_admin()
returns boolean language sql stable
as $$ select public.jwt_role() = 'admin' $$;

create or replace function public.is_field_user()
returns boolean language sql stable
as $$ select public.jwt_role() = 'field_user' $$;
