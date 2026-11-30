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
