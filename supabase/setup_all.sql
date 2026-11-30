-- RESQ: complete Supabase setup (schema, RLS, supplies, demo supplies). Paste into Supabase → SQL Editor → Run.
-- Generated from supabase/migrations/0001–0003 + supabase/seed_supplies.sql. Run once on a fresh project.

-- ═════════ supabase/migrations/0001_schema.sql ═════════
-- RESQ schema (PostgreSQL / Supabase). Requires PostGIS-free design: lat/lng + generated geography column.
create extension if not exists pgcrypto;
create extension if not exists postgis;

create table roles (
  key text primary key check (key in ('reporter','volunteer','responder','dispatcher','admin')),
  label text not null, rank int not null
);
insert into roles values ('reporter','Public Reporter',0),('volunteer','Volunteer',1),('responder','Responder',2),('dispatcher','Dispatcher',3),('admin','Administrator',4);

create table profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null, email text unique not null,
  role text not null default 'volunteer' references roles(key),
  active boolean not null default true,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);

create sequence incident_ref_seq start 1020;

create table incidents (
  id uuid primary key default gen_random_uuid(),
  ref text unique not null default ('RQ-' || nextval('incident_ref_seq')),
  category text not null check (category in ('medical','fire','accident','flood','disaster','crime','missing','other')),
  description text not null check (char_length(description) between 10 and 2000),
  locality text not null, address text,
  lat double precision not null check (lat between -90 and 90), lng double precision not null check (lng between -180 and 180),
  geo geography(point,4326) generated always as (st_setsrid(st_makepoint(lng, lat),4326)::geography) stored,
  affected int not null default 0 check (affected >= 0),
  reported_severity int not null check (reported_severity between 1 and 4),
  status text not null default 'reported' check (status in ('reported','triaged','dispatched','en_route','in_progress','resolved','merged')),
  priority text not null default 'P2' check (priority in ('P0','P1','P2','P3')),
  priority_overridden boolean not null default false,
  ai_confidence numeric(3,2), ai_reasoning text, ai_factors jsonb not null default '[]', ai_actions jsonb not null default '[]', ai_summary text,
  ai_source text check (ai_source in ('claude','rules')),
  anonymous boolean not null default false,
  reporter_name text, reporter_contact text,           -- sensitive: dispatcher/admin only (see RLS view)
  merged_into uuid references incidents(id),
  first_response_at timestamptz, resolved_at timestamptz,
  is_demo boolean not null default false,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create index incidents_status_idx on incidents(status);
create index incidents_priority_idx on incidents(priority);
create index incidents_created_idx on incidents(created_at desc);
create index incidents_geo_idx on incidents using gist(geo);

create table incident_reports (
  id uuid primary key default gen_random_uuid(),
  incident_id uuid not null references incidents(id) on delete cascade,
  source text not null default 'public_form' check (source in ('public_form','merged')),
  ip_hash text, created_at timestamptz not null default now()
);
create index on incident_reports(incident_id);

create table incident_duplicates (
  id uuid primary key default gen_random_uuid(),
  incident_id uuid not null references incidents(id) on delete cascade,
  other_id uuid not null references incidents(id) on delete cascade,
  score numeric(3,2) not null check (score between 0 and 1),
  distance_m int not null, time_diff_min int not null, matches jsonb not null default '[]',
  status text not null default 'pending' check (status in ('pending','merged','separate','investigating')),
  reviewed_by uuid references profiles(id), reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  check (incident_id <> other_id), unique (incident_id, other_id)
);

create table response_resources (
  id text primary key, name text not null,
  type text not null check (type in ('ambulance','fire','medical_volunteer','rescue','relief','police')),
  status text not null default 'available' check (status in ('available','assigned','en_route','on_scene','busy','offline')),
  lat double precision not null, lng double precision not null,
  capabilities text[] not null default '{}',
  assigned_incident_id uuid references incidents(id) on delete set null,
  is_demo boolean not null default false,
  last_update timestamptz not null default now(), created_at timestamptz not null default now()
);
create index on response_resources(status); create index on response_resources(type);

create table resource_assignments (
  id uuid primary key default gen_random_uuid(),
  incident_id uuid not null references incidents(id) on delete cascade,
  resource_id text not null references response_resources(id),
  status text not null default 'assigned' check (status in ('assigned','en_route','on_scene','completed','cancelled')),
  assigned_by uuid references profiles(id), notes text,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create index on resource_assignments(incident_id); create index on resource_assignments(resource_id);
create unique index one_active_assignment_per_resource on resource_assignments(resource_id) where status in ('assigned','en_route','on_scene');

create table volunteers (
  id uuid primary key default gen_random_uuid(),
  user_id uuid unique references profiles(id) on delete set null,
  full_name text not null, email text unique not null, phone text not null,
  certifications text[] not null default '{}', service_area text not null,
  availability text not null default 'available' check (availability in ('available','unavailable','on_task')),
  lat double precision, lng double precision, verified boolean not null default false,
  emergency_contact text not null, is_demo boolean not null default false,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table volunteer_skills (
  volunteer_id uuid not null references volunteers(id) on delete cascade, skill text not null,
  primary key (volunteer_id, skill)
);
create table volunteer_assignments (
  id uuid primary key default gen_random_uuid(),
  incident_id uuid not null references incidents(id) on delete cascade,
  volunteer_id uuid references volunteers(id), title text not null, required_skill text not null,
  risk text not null default 'standard' check (risk in ('standard','high')),
  status text not null default 'open' check (status in ('open','offered','accepted','declined','in_progress','completed')),
  completed_note text, created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create index on volunteer_assignments(status); create index on volunteer_assignments(volunteer_id);

create table notifications (
  id uuid primary key default gen_random_uuid(),
  audience text not null check (audience in ('reporter','volunteer','responder','dispatcher','admin','ops','all')),
  user_id uuid references profiles(id) on delete cascade,
  title text not null, body text not null, level text not null default 'info' check (level in ('info','success','warning','critical')),
  incident_id uuid references incidents(id) on delete cascade,
  read_by uuid[] not null default '{}', created_at timestamptz not null default now()
);
create table incident_timeline (
  id uuid primary key default gen_random_uuid(), incident_id uuid not null references incidents(id) on delete cascade,
  type text not null, message text not null, actor text not null, created_at timestamptz not null default now()
);
create index on incident_timeline(incident_id, created_at desc);
create table incident_notes (
  id uuid primary key default gen_random_uuid(), incident_id uuid not null references incidents(id) on delete cascade,
  body text not null check (char_length(body) between 2 and 2000), author_id uuid references profiles(id), author_name text not null,
  created_at timestamptz not null default now()
);
create table incident_attachments (
  id uuid primary key default gen_random_uuid(), incident_id uuid references incidents(id) on delete cascade,
  storage_path text not null, file_name text not null, size_bytes int not null check (size_bytes <= 5242880),
  mime text not null check (mime in ('image/jpeg','image/png','image/webp')), created_at timestamptz not null default now()
);
create table audit_logs (
  id uuid primary key default gen_random_uuid(), actor text not null, role text not null, action text not null,
  entity text not null, entity_id text not null, detail text, created_at timestamptz not null default now()
);
create index on audit_logs(created_at desc);

create function touch_updated_at() returns trigger language plpgsql as $$ begin new.updated_at = now(); return new; end $$;
do $$ declare t text; begin
  foreach t in array array['profiles','incidents','resource_assignments','volunteers','volunteer_assignments'] loop
    execute format('create trigger %I_touch before update on %I for each row execute function touch_updated_at()', t, t);
  end loop; end $$;

-- Realtime publication for live dashboards
alter publication supabase_realtime add table incidents, response_resources, resource_assignments, volunteer_assignments, notifications, incident_timeline;

-- ═════════ supabase/migrations/0002_rls.sql ═════════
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

-- ═════════ supabase/migrations/0003_supplies.sql ═════════
-- RESQ supplies: product catalogue, categories, stock locations, inventory batches with expiry dates,
-- and supply orders. Users are the existing `profiles` table (one row per Supabase Auth user).
-- Run after 0001_schema.sql and 0002_rls.sql.

-- ───────────── Users: create a profile automatically for every new Supabase Auth user ─────────────
-- New sign-ups get the least-privileged role ('volunteer'); only an admin can raise a role (profiles_admin_write).
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, full_name, email, role)
  values (new.id, coalesce(nullif(new.raw_user_meta_data->>'full_name', ''), split_part(new.email, '@', 1)), new.email, 'volunteer')
  on conflict (id) do nothing;
  return new;
end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

-- Users may edit their own profile, but only an admin can change a role or the active flag (enforced by trigger,
-- so it cannot be bypassed by any policy combination).
create or replace function public.protect_profile_fields() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if (new.role is distinct from old.role or new.active is distinct from old.active or new.email is distinct from old.email)
     and not is_admin() and current_user <> 'service_role' then
    raise exception 'Only an administrator can change role, status or email' using errcode = '42501';
  end if;
  return new;
end $$;
create trigger profiles_protect before update on profiles for each row execute function public.protect_profile_fields();
create policy profiles_self_update on profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

-- ───────────── Catalogue ─────────────
create table supply_categories (
  id uuid primary key default gen_random_uuid(),
  name text unique not null check (char_length(name) between 2 and 60),
  description text, icon text,
  created_at timestamptz not null default now()
);

create table products (
  id uuid primary key default gen_random_uuid(),
  sku text unique not null check (char_length(sku) between 2 and 40),
  name text not null check (char_length(name) between 2 and 120),
  category_id uuid not null references supply_categories(id) on delete restrict,
  unit text not null default 'pcs' check (unit in ('pcs','box','pack','kit','litre','kg','bottle','unit')),
  description text,
  min_stock int not null default 0 check (min_stock >= 0),          -- reorder level across all locations
  tracks_expiry boolean not null default true,
  active boolean not null default true,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create index on products(category_id);

create table stock_locations (
  id uuid primary key default gen_random_uuid(),
  name text unique not null,
  kind text not null default 'warehouse' check (kind in ('warehouse','hospital','relief_camp','vehicle','fire_station')),
  area text, lat double precision, lng double precision,
  created_at timestamptz not null default now()
);

-- ───────────── Inventory: one row per batch, so every lot keeps its own expiry date ─────────────
create table inventory_batches (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references products(id) on delete cascade,
  location_id uuid not null references stock_locations(id) on delete restrict,
  batch_code text,
  quantity int not null check (quantity >= 0),
  expiry_date date,                                                  -- null for items that don't expire
  received_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on inventory_batches(product_id);
create index on inventory_batches(location_id);
create index on inventory_batches(expiry_date) where quantity > 0;

-- ───────────── Orders: supply requests raised by responders, approved and dispatched by coordinators ─────────────
create sequence supply_order_seq start 101;
create table supply_orders (
  id uuid primary key default gen_random_uuid(),
  ref text unique not null default ('SO-' || nextval('supply_order_seq')),
  requested_by uuid not null default auth.uid() references profiles(id),
  incident_ref text,                                                 -- optional link to an RESQ incident (e.g. RQ-1032)
  deliver_to text,
  priority text not null default 'normal' check (priority in ('normal','urgent')),
  status text not null default 'requested' check (status in ('requested','approved','dispatched','delivered','cancelled')),
  notes text check (char_length(notes) <= 500),
  decided_by uuid references profiles(id),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table supply_order_items (
  order_id uuid not null references supply_orders(id) on delete cascade,
  product_id uuid not null references products(id),
  quantity int not null check (quantity > 0),
  primary key (order_id, product_id)
);

do $$ declare t text; begin
  foreach t in array array['products','inventory_batches','supply_orders'] loop
    execute format('create trigger %I_touch before update on %I for each row execute function touch_updated_at()', t, t);
  end loop; end $$;

-- ───────────── Read model: stock per product, with expiry warnings ─────────────
-- security_invoker = true makes the view obey the caller's RLS on the underlying tables.
create view inventory_summary with (security_invoker = true) as
  select p.id as product_id, p.sku, p.name, p.unit, p.min_stock, p.tracks_expiry, c.id as category_id, c.name as category,
         coalesce(sum(b.quantity) filter (where b.expiry_date is null or b.expiry_date >= current_date), 0)::int as usable_qty,
         coalesce(sum(b.quantity) filter (where b.expiry_date < current_date), 0)::int as expired_qty,
         coalesce(sum(b.quantity) filter (where b.expiry_date between current_date and current_date + 30), 0)::int as expiring_30d_qty,
         min(b.expiry_date) filter (where b.quantity > 0 and b.expiry_date >= current_date) as next_expiry,
         count(distinct b.location_id) filter (where b.quantity > 0) as locations
  from products p
  join supply_categories c on c.id = p.category_id
  left join inventory_batches b on b.product_id = p.id
  where p.active
  group by p.id, c.id;

-- ───────────── Dispatch: first-expiry-first-out, atomic, coordinators only ─────────────
create or replace function public.dispatch_supply_order(p_order uuid) returns void
language plpgsql security definer set search_path = public as $$
declare it record; b record; need int;
begin
  if not is_dispatcher() then raise exception 'Only dispatchers and admins can dispatch supplies' using errcode = '42501'; end if;
  perform 1 from supply_orders where id = p_order and status = 'approved' for update;
  if not found then raise exception 'Order must be approved before it is dispatched'; end if;
  for it in select product_id, quantity from supply_order_items where order_id = p_order loop
    need := it.quantity;
    for b in select id, quantity from inventory_batches
             where product_id = it.product_id and quantity > 0 and (expiry_date is null or expiry_date >= current_date)
             order by expiry_date nulls last, received_at for update loop
      exit when need = 0;
      update inventory_batches set quantity = quantity - least(b.quantity, need) where id = b.id;
      need := need - least(b.quantity, need);
    end loop;
    if need > 0 then raise exception 'Not enough usable (unexpired) stock for product %', it.product_id; end if;
  end loop;
  update supply_orders set status = 'dispatched', decided_by = auth.uid() where id = p_order;
end $$;
revoke all on function public.dispatch_supply_order(uuid) from public;
grant execute on function public.dispatch_supply_order(uuid) to authenticated;

-- ───────────── Row Level Security ─────────────
alter table supply_categories enable row level security;
alter table products enable row level security;
alter table stock_locations enable row level security;
alter table inventory_batches enable row level security;
alter table supply_orders enable row level security;
alter table supply_order_items enable row level security;

-- Any signed-in, active RESQ user (volunteer and up) can see the catalogue and where stock is held.
create policy cat_read on supply_categories for select to authenticated using (app_role() is not null);
create policy prod_read on products for select to authenticated using (app_role() is not null);
create policy loc_read on stock_locations for select to authenticated using (app_role() is not null);
-- Quantities and expiry dates are operational data: responders and above.
create policy inv_read on inventory_batches for select to authenticated using (is_ops());
-- Only dispatchers/admins change the catalogue or stock levels.
create policy cat_write on supply_categories for all to authenticated using (is_dispatcher()) with check (is_dispatcher());
create policy prod_write on products for all to authenticated using (is_dispatcher()) with check (is_dispatcher());
create policy loc_write on stock_locations for all to authenticated using (is_dispatcher()) with check (is_dispatcher());
create policy inv_write on inventory_batches for all to authenticated using (is_dispatcher()) with check (is_dispatcher());

-- Orders: responders+ can raise them for themselves; they see their own, dispatchers see all.
create policy ord_read on supply_orders for select to authenticated using (requested_by = auth.uid() or is_dispatcher());
create policy ord_insert on supply_orders for insert to authenticated with check (is_ops() and requested_by = auth.uid() and status = 'requested');
create policy ord_dispatch_update on supply_orders for update to authenticated using (is_dispatcher()) with check (is_dispatcher());
-- A requester may only cancel their own order while it is still waiting.
create policy ord_self_cancel on supply_orders for update to authenticated
  using (requested_by = auth.uid() and status = 'requested') with check (requested_by = auth.uid() and status = 'cancelled');

create policy item_read on supply_order_items for select to authenticated
  using (exists (select 1 from supply_orders o where o.id = order_id and (o.requested_by = auth.uid() or is_dispatcher())));
create policy item_insert on supply_order_items for insert to authenticated
  with check (exists (select 1 from supply_orders o where o.id = order_id and o.requested_by = auth.uid() and o.status = 'requested'));
create policy item_dispatch_write on supply_order_items for all to authenticated using (is_dispatcher()) with check (is_dispatcher());

-- Realtime: stream stock and order changes to the Supplies page (RLS still applies to each subscriber).
alter publication supabase_realtime add table inventory_batches, supply_orders;

-- ═════════ supabase/seed_supplies.sql ═════════
-- Demo supplies for the Bengaluru demo region (DEMO DATA). Safe to re-run: clears and re-inserts supplies only.
-- Run in the Supabase SQL editor after the migrations.
delete from supply_order_items; delete from supply_orders; delete from inventory_batches; delete from products; delete from stock_locations; delete from supply_categories;

insert into supply_categories (name, description, icon) values
  ('Medical', 'First aid, medicines and oxygen', 'HeartPulse'),
  ('Food & water', 'Drinking water, rations and ORS', 'Droplets'),
  ('Shelter', 'Tarpaulins, blankets and bedding', 'Tent'),
  ('Rescue equipment', 'Gear for search, water and fire rescue', 'LifeBuoy'),
  ('Hygiene', 'Sanitation and hygiene kits', 'Sparkles');

insert into stock_locations (name, kind, area, lat, lng) values
  ('Central relief warehouse', 'warehouse', 'Peenya', 13.0285, 77.5197),
  ('Koramangala relief camp', 'relief_camp', 'Koramangala', 12.9352, 77.6245),
  ('Victoria Hospital store', 'hospital', 'Majestic', 12.9637, 77.5738),
  ('Whitefield fire station', 'fire_station', 'Whitefield', 12.9698, 77.75);

insert into products (sku, name, category_id, unit, min_stock, tracks_expiry, description)
select v.sku, v.name, c.id, v.unit, v.min_stock, v.tracks_expiry, v.descr
from (values
  ('MED-FAK', 'First aid kit', 'Medical', 'kit', 40, true, 'Bandages, antiseptic, gloves'),
  ('MED-ORS', 'ORS sachets', 'Food & water', 'pack', 300, true, 'Oral rehydration salts, 20 per pack'),
  ('MED-PCM', 'Paracetamol 500 mg', 'Medical', 'box', 60, true, 'Strip box of 100 tablets'),
  ('MED-O2', 'Oxygen cylinder (small)', 'Medical', 'unit', 10, false, 'Portable medical oxygen'),
  ('FW-H2O', 'Drinking water 1 L', 'Food & water', 'bottle', 1000, true, 'Sealed bottled water'),
  ('FW-RAT', 'Dry ration pack', 'Food & water', 'pack', 200, true, 'Family pack for 3 days'),
  ('SH-BLK', 'Woollen blanket', 'Shelter', 'pcs', 150, false, null),
  ('SH-TRP', 'Tarpaulin 4×6 m', 'Shelter', 'pcs', 80, false, null),
  ('RS-LJK', 'Life jacket', 'Rescue equipment', 'pcs', 30, false, 'Adult size, flood rescue'),
  ('RS-TRC', 'Rechargeable torch', 'Rescue equipment', 'pcs', 50, false, null),
  ('HY-KIT', 'Hygiene kit', 'Hygiene', 'kit', 100, true, 'Soap, sanitiser, sanitary pads, toothbrush'),
  ('HY-CHL', 'Chlorine tablets', 'Hygiene', 'box', 40, true, 'Water purification')
) as v(sku, name, cat, unit, min_stock, tracks_expiry, descr)
join supply_categories c on c.name = v.cat;

-- Batches: several expiry dates per product so expiring-soon and expired stock are visible.
insert into inventory_batches (product_id, location_id, batch_code, quantity, expiry_date)
select p.id, l.id, v.batch, v.qty, case when v.days is null then null else current_date + v.days end
from (values
  ('MED-FAK', 'Central relief warehouse', 'FAK-2611', 60, 400), ('MED-FAK', 'Koramangala relief camp', 'FAK-2604', 12, 21),
  ('MED-ORS', 'Central relief warehouse', 'ORS-A1', 220, 180), ('MED-ORS', 'Koramangala relief camp', 'ORS-B7', 40, 9),
  ('MED-PCM', 'Victoria Hospital store', 'PCM-881', 25, 26), ('MED-PCM', 'Central relief warehouse', 'PCM-902', 30, 300),
  ('MED-O2', 'Victoria Hospital store', 'O2-12', 6, null),
  ('FW-H2O', 'Central relief warehouse', 'H2O-77', 1400, 210), ('FW-H2O', 'Koramangala relief camp', 'H2O-61', 180, -4),
  ('FW-RAT', 'Central relief warehouse', 'RAT-19', 150, 75),
  ('SH-BLK', 'Central relief warehouse', null, 320, null), ('SH-TRP', 'Koramangala relief camp', null, 45, null),
  ('RS-LJK', 'Whitefield fire station', null, 18, null), ('RS-TRC', 'Whitefield fire station', null, 64, null),
  ('HY-KIT', 'Koramangala relief camp', 'HYG-5', 70, 365), ('HY-CHL', 'Central relief warehouse', 'CL-33', 12, 14)
) as v(sku, loc, batch, qty, days)
join products p on p.sku = v.sku join stock_locations l on l.name = v.loc;

-- ═════════ supabase/migrations/0004_grants.sql ═════════
-- Table privileges for signed-in users. Newer Supabase projects don't grant these automatically.
-- Privileges only open the door: Row Level Security (0002/0003) still decides which rows each user can see or change.
-- Logged-out visitors (anon) get nothing — public reports go through the RESQ server API instead.
grant usage on schema public to authenticated;
grant select on all tables in schema public to authenticated;
grant insert, update, delete on profiles, supply_categories, products, stock_locations, inventory_batches,
  supply_orders, supply_order_items, incidents, incident_duplicates, response_resources, resource_assignments,
  volunteers, volunteer_skills, volunteer_assignments, notifications, incident_timeline, incident_notes, incident_attachments
  to authenticated;
grant usage, select on all sequences in schema public to authenticated;
grant execute on function public.dispatch_supply_order(uuid) to authenticated;
revoke all on all tables in schema public from anon;
