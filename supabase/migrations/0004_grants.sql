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
