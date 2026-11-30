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
