-- Row Level Security. Public reporters have NO direct table access: reports go through the server API (service role),
-- which validates, rate-limits and sanitises. Staff roles are resolved from profiles.role.
create or replace function app_role() returns text language sql stable security definer set search_path = public as
$$ select role from profiles where id = auth.uid() and active $$;
create or replace function is_ops() returns boolean language sql stable as $$ select app_role() in ('responder','dispatcher','admin') $$;
create or replace function is_dispatcher() returns boolean language sql stable as $$ select app_role() in ('dispatcher','admin') $$;
create or replace function is_admin() returns boolean language sql stable as $$ select app_role() = 'admin' $$;

do $$ declare t text; begin
  foreach t in array array['profiles','roles','incidents','incident_reports','incident_duplicates','response_resources','resource_assignments','volunteers','volunteer_skills','volunteer_assignments','notifications','incident_timeline','incident_notes','incident_attachments','audit_logs'] loop
    execute format('alter table %I enable row level security', t);
  end loop; end $$;

create policy roles_read on roles for select using (true);
create policy profiles_self on profiles for select using (id = auth.uid() or is_admin());
create policy profiles_admin_write on profiles for update using (is_admin());

-- Incidents: staff read; reporter contact is hidden from non-dispatchers via the view below.
create policy incidents_ops_read on incidents for select using (is_ops());
create policy incidents_dispatch_write on incidents for update using (is_dispatcher());
create view incidents_staff as
  select i.id, i.ref, i.category, i.description, i.locality, i.address, i.lat, i.lng, i.affected, i.reported_severity, i.status, i.priority, i.priority_overridden,
         i.ai_confidence, i.ai_reasoning, i.ai_factors, i.ai_actions, i.ai_summary, i.ai_source, i.anonymous, i.merged_into, i.first_response_at, i.resolved_at, i.is_demo, i.created_at, i.updated_at,
         case when is_dispatcher() then i.reporter_name end as reporter_name, case when is_dispatcher() then i.reporter_contact end as reporter_contact
  from incidents i where is_ops();

create policy dup_ops_read on incident_duplicates for select using (is_ops());
create policy dup_dispatch_write on incident_duplicates for update using (is_dispatcher());
create policy res_ops_read on response_resources for select using (is_ops());
create policy res_dispatch_write on response_resources for all using (is_dispatcher());
create policy asg_ops_read on resource_assignments for select using (is_ops());
create policy asg_dispatch_write on resource_assignments for insert with check (is_dispatcher());
create policy asg_responder_update on resource_assignments for update using (is_ops());

-- Volunteers: own row; dispatcher+ see all. Exact location/contact never reach responders (use a masked view in the API).
create policy vol_self on volunteers for select using (user_id = auth.uid() or is_dispatcher());
create policy vol_self_update on volunteers for update using (user_id = auth.uid() or is_dispatcher());
create policy vskill_self on volunteer_skills for all using (exists (select 1 from volunteers v where v.id = volunteer_id and (v.user_id = auth.uid() or is_dispatcher())));
create policy vasg_visible on volunteer_assignments for select using (
  is_ops() or volunteer_id in (select id from volunteers where user_id = auth.uid())
  or (status = 'open' and (risk = 'standard' or exists (select 1 from volunteers v where v.user_id = auth.uid() and v.verified and cardinality(v.certifications) > 0))));
create policy vasg_write on volunteer_assignments for all using (is_dispatcher() or volunteer_id in (select id from volunteers where user_id = auth.uid()));

create policy notif_visible on notifications for select using (user_id = auth.uid() or (user_id is null and (audience = 'all' or audience = app_role() or (audience = 'ops' and is_ops()))));
create policy tl_ops_read on incident_timeline for select using (is_ops());
create policy notes_ops on incident_notes for select using (is_ops());
create policy notes_ops_insert on incident_notes for insert with check (is_ops());
create policy att_ops_read on incident_attachments for select using (is_ops());
create policy audit_read on audit_logs for select using (is_dispatcher());
-- All writes to audit_logs / incident_timeline / incident_attachments / incident_reports come from the server (service role bypasses RLS).

-- Storage: private bucket for evidence uploads (server uploads with the service role; staff read via signed URLs).
insert into storage.buckets (id, name, public) values ('incident-evidence','incident-evidence', false) on conflict do nothing;
