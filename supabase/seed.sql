-- Minimal Supabase seed. The full Bengaluru demo dataset (≥15 incidents, 17 resources, 16 volunteers, history) is generated
-- by lib/server/seed.ts for the built-in demo store; this file seeds the same resource roster for a Supabase project.
insert into response_resources (id, name, type, status, lat, lng, capabilities, is_demo) values
 ('AMB-01','Ambulance A-101','ambulance','available',12.9372,77.6275,'{ALS,BLS,Oxygen,Defibrillator}',true),
 ('AMB-02','Ambulance A-102','ambulance','available',12.9744,77.6428,'{BLS,Oxygen}',true),
 ('AMB-03','Ambulance A-103','ambulance','available',13.0418,77.5930,'{ALS,Oxygen,Defibrillator}',true),
 ('FIRE-01','Fire Unit F-21','fire','available',12.9598,77.7380,'{Firefighting,Ladder,"Rescue Cutter"}',true),
 ('FIRE-02','Fire Unit F-22','fire','available',13.0205,77.5297,'{Firefighting,HazMat,Ladder}',true),
 ('RSC-01','Rescue Team R-11','rescue','available',12.8392,77.6702,'{"Water Rescue","Search & Rescue"}',true),
 ('RSC-02','Rescue Team R-12','rescue','available',12.9184,77.6678,'{"Water Rescue",Extrication,"Search & Rescue"}',true),
 ('MED-01','Medical Volunteers M-31','medical_volunteer','available',12.9146,77.6434,'{"First Aid","CPR/BLS",Triage}',true),
 ('REL-01','Relief Team L-41','relief','available',13.0967,77.5993,'{Shelter,"Food & Water",Logistics}',true),
 ('SAF-01','Safety Team S-51','police','available',12.9884,77.6308,'{"Traffic Control","Crowd Control",Investigation}',true)
on conflict do nothing;
