-- =============================================================================
-- 002_rls.sql
--
-- Row Level Security. Every table, no exceptions.
--
-- What this layer is for: the anon key ships to the browser, so anyone holding
-- a session can call the Supabase REST endpoint directly and skip the app
-- entirely. These policies are what answers that request. The application's own
-- requireRole() checks are the first gate; this is the one that does not depend
-- on the app being correct.
--
-- Rules encoded here:
--   * organisation isolation on every table
--   * admin: full read and write inside its own organisation
--   * field_user: reads the location catalogue (the map needs it), reads only
--     its OWN routes and work orders, writes only its own service reports and
--     tickets, and can never write a site, customer or asset
--   * nobody updates or deletes a signed ticket, including an admin
--   * nobody writes audit_log or ticket_counters through the API
--
-- Gate codes are not protected by a policy — Postgres has no column-level RLS.
-- They are withheld in src/db/queries/sites.ts, which only selects gate_code
-- for a site on the requesting driver's own route.
-- =============================================================================

alter table public.organizations   enable row level security;
alter table public.regions         enable row level security;
alter table public.users           enable row level security;
alter table public.customers       enable row level security;
alter table public.sites           enable row level security;
alter table public.assets          enable row level security;
alter table public.service_types   enable row level security;
alter table public.vehicles        enable row level security;
alter table public.routes          enable row level security;
alter table public.work_orders     enable row level security;
alter table public.service_reports enable row level security;
alter table public.service_tickets enable row level security;
alter table public.ticket_counters enable row level security;
alter table public.audit_log       enable row level security;

-- Start from a clean slate so this file can be re-applied.
do $$
declare
  r record;
begin
  for r in
    select schemaname, tablename, policyname
      from pg_policies
     where schemaname = 'public'
       and policyname <> 'auth_admin_reads_users'
  loop
    execute format('drop policy %I on %I.%I', r.policyname, r.schemaname, r.tablename);
  end loop;
end;
$$;


-- -----------------------------------------------------------------------------
-- Reference data: readable inside the organisation, writable by admins only.
-- -----------------------------------------------------------------------------

create policy org_read on public.organizations
  for select to authenticated using (id = public.jwt_org());

create policy region_read on public.regions
  for select to authenticated using (organization_id = public.jwt_org());
create policy region_write on public.regions
  for all to authenticated
  using (organization_id = public.jwt_org() and public.is_admin())
  with check (organization_id = public.jwt_org() and public.is_admin());

create policy service_type_read on public.service_types
  for select to authenticated using (organization_id = public.jwt_org());
create policy service_type_write on public.service_types
  for all to authenticated
  using (organization_id = public.jwt_org() and public.is_admin())
  with check (organization_id = public.jwt_org() and public.is_admin());

create policy vehicle_read on public.vehicles
  for select to authenticated using (organization_id = public.jwt_org());
create policy vehicle_write on public.vehicles
  for all to authenticated
  using (organization_id = public.jwt_org() and public.is_admin())
  with check (organization_id = public.jwt_org() and public.is_admin());


-- -----------------------------------------------------------------------------
-- Users: a driver sees only their own row. Only an admin manages users.
-- -----------------------------------------------------------------------------

create policy user_read_self on public.users
  for select to authenticated
  using (organization_id = public.jwt_org() and (public.is_admin() or id = public.jwt_app_user()));

create policy user_write_admin on public.users
  for all to authenticated
  using (organization_id = public.jwt_org() and public.is_admin())
  with check (organization_id = public.jwt_org() and public.is_admin());


-- -----------------------------------------------------------------------------
-- Location catalogue: customers, sites, assets.
--
-- Field users read all active records — the map is a working tool and a driver
-- gets diverted to a site that is not on their sheet. They never write. The
-- write policies are admin-only and the app also blocks these endpoints, so a
-- field user hits a wall in two independent places.
-- -----------------------------------------------------------------------------

create policy customer_read on public.customers
  for select to authenticated
  using (organization_id = public.jwt_org() and (public.is_admin() or deleted_at is null));
create policy customer_write on public.customers
  for all to authenticated
  using (organization_id = public.jwt_org() and public.is_admin())
  with check (organization_id = public.jwt_org() and public.is_admin());

create policy site_read on public.sites
  for select to authenticated
  using (organization_id = public.jwt_org() and (public.is_admin() or deleted_at is null));
create policy site_write on public.sites
  for all to authenticated
  using (organization_id = public.jwt_org() and public.is_admin())
  with check (organization_id = public.jwt_org() and public.is_admin());

create policy asset_read on public.assets
  for select to authenticated
  using (organization_id = public.jwt_org() and (public.is_admin() or deleted_at is null));
create policy asset_write on public.assets
  for all to authenticated
  using (organization_id = public.jwt_org() and public.is_admin())
  with check (organization_id = public.jwt_org() and public.is_admin());


-- -----------------------------------------------------------------------------
-- The day's work: routes and work orders.
--
-- This is where the field_user restriction actually bites. A driver reads the
-- route assigned to them and nothing else — not another driver's route, not an
-- unassigned one.
-- -----------------------------------------------------------------------------

create policy route_read on public.routes
  for select to authenticated
  using (
    organization_id = public.jwt_org()
    and (public.is_admin() or assigned_user_id = public.jwt_app_user())
  );

create policy route_write_admin on public.routes
  for all to authenticated
  using (organization_id = public.jwt_org() and public.is_admin())
  with check (organization_id = public.jwt_org() and public.is_admin());

-- A driver may move their own route through its lifecycle, and nothing else.
create policy route_progress_field on public.routes
  for update to authenticated
  using (
    organization_id = public.jwt_org()
    and public.is_field_user()
    and assigned_user_id = public.jwt_app_user()
  )
  with check (
    organization_id = public.jwt_org()
    and assigned_user_id = public.jwt_app_user()
  );

create policy work_order_read on public.work_orders
  for select to authenticated
  using (
    organization_id = public.jwt_org()
    and (
      public.is_admin()
      or exists (
        select 1 from public.routes r
         where r.id = work_orders.route_id
           and r.assigned_user_id = public.jwt_app_user()
      )
    )
  );

create policy work_order_write_admin on public.work_orders
  for all to authenticated
  using (organization_id = public.jwt_org() and public.is_admin())
  with check (organization_id = public.jwt_org() and public.is_admin());

-- A driver advances status on their own stops. They cannot create, delete, or
-- reassign one.
create policy work_order_progress_field on public.work_orders
  for update to authenticated
  using (
    organization_id = public.jwt_org()
    and public.is_field_user()
    and exists (
      select 1 from public.routes r
       where r.id = work_orders.route_id
         and r.assigned_user_id = public.jwt_app_user()
    )
  )
  with check (
    organization_id = public.jwt_org()
    and exists (
      select 1 from public.routes r
       where r.id = work_orders.route_id
         and r.assigned_user_id = public.jwt_app_user()
    )
  );


-- -----------------------------------------------------------------------------
-- What happened on site: service reports.
--
-- A driver writes the report for their own stop. Nobody deletes one.
-- -----------------------------------------------------------------------------

create policy service_report_read on public.service_reports
  for select to authenticated
  using (
    organization_id = public.jwt_org()
    and (
      public.is_admin()
      or exists (
        select 1
          from public.work_orders w
          join public.routes r on r.id = w.route_id
         where w.id = service_reports.work_order_id
           and r.assigned_user_id = public.jwt_app_user()
      )
    )
  );

create policy service_report_insert on public.service_reports
  for insert to authenticated
  with check (
    organization_id = public.jwt_org()
    and (
      public.is_admin()
      or exists (
        select 1
          from public.work_orders w
          join public.routes r on r.id = w.route_id
         where w.id = service_reports.work_order_id
           and r.assigned_user_id = public.jwt_app_user()
      )
    )
  );

create policy service_report_update on public.service_reports
  for update to authenticated
  using (
    organization_id = public.jwt_org()
    and (
      public.is_admin()
      or exists (
        select 1
          from public.work_orders w
          join public.routes r on r.id = w.route_id
         where w.id = service_reports.work_order_id
           and r.assigned_user_id = public.jwt_app_user()
      )
    )
  )
  with check (organization_id = public.jwt_org());


-- -----------------------------------------------------------------------------
-- Signed tickets: append only.
--
-- No UPDATE policy and no DELETE policy exists on this table — not for a
-- driver, not for an admin. A signed ticket is a document that was handed to
-- someone. A correction is a new row with supersedes_ticket_id set.
-- -----------------------------------------------------------------------------

create policy service_ticket_read on public.service_tickets
  for select to authenticated
  using (
    organization_id = public.jwt_org()
    and (
      public.is_admin()
      or exists (
        select 1
          from public.service_reports sr
          join public.work_orders w on w.id = sr.work_order_id
          join public.routes r on r.id = w.route_id
         where sr.id = service_tickets.service_report_id
           and r.assigned_user_id = public.jwt_app_user()
      )
    )
  );

create policy service_ticket_insert on public.service_tickets
  for insert to authenticated
  with check (
    organization_id = public.jwt_org()
    and exists (
      select 1
        from public.service_reports sr
        join public.work_orders w on w.id = sr.work_order_id
        join public.routes r on r.id = w.route_id
       where sr.id = service_tickets.service_report_id
         and (public.is_admin() or r.assigned_user_id = public.jwt_app_user())
    )
  );


-- -----------------------------------------------------------------------------
-- Records nobody edits through the API.
--
-- RLS is enabled on both tables and no policy grants anything, so every
-- request through the anon or authenticated role is denied. audit_log is
-- written by server code holding the service role; ticket_counters is written
-- only inside allocate_ticket_no().
--
-- Admins read the audit trail, because a trail nobody can read is decoration.
-- -----------------------------------------------------------------------------

create policy audit_read_admin on public.audit_log
  for select to authenticated
  using (organization_id = public.jwt_org() and public.is_admin());


-- -----------------------------------------------------------------------------
-- Table grants. RLS narrows what a role may touch; it does not grant access in
-- the first place. Nothing is granted to anon: this app has no public surface.
-- -----------------------------------------------------------------------------

revoke all on all tables in schema public from anon;

grant select on public.organizations, public.regions, public.service_types,
               public.vehicles, public.users, public.customers, public.sites,
               public.assets, public.routes, public.work_orders,
               public.service_reports, public.service_tickets, public.audit_log
  to authenticated;

grant insert, update, delete on public.regions, public.service_types,
               public.vehicles, public.users, public.customers, public.sites,
               public.assets, public.routes, public.work_orders
  to authenticated;

grant insert, update on public.service_reports to authenticated;
grant insert on public.service_tickets to authenticated;
