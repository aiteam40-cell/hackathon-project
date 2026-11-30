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
