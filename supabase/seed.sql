-- LOCAL DEVELOPMENT SEED ONLY. Runs on `supabase db reset`, never on a remote
-- project. Synthetic data: district names are public geography; schools and
-- units are invented placeholders. No people and no accounts are created
-- here; use supabase/scripts/create-dev-admin.sh for a local login.

insert into public.organisations (id, name, code) values
    ('a0000000-0000-0000-0000-000000000001', 'HSGA Telangana (local dev)', 'HSGA-TG-DEV');

insert into public.districts (id, organisation_id, name, code) values
    ('a1000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001', 'Hyderabad', 'HYD'),
    ('a1000000-0000-0000-0000-000000000002', 'a0000000-0000-0000-0000-000000000001', 'Ranga Reddy', 'RR'),
    ('a1000000-0000-0000-0000-000000000003', 'a0000000-0000-0000-0000-000000000001', 'Medchal–Malkajgiri', 'MDL'),
    ('a1000000-0000-0000-0000-000000000004', 'a0000000-0000-0000-0000-000000000001', 'Hanumakonda', 'HNK'),
    ('a1000000-0000-0000-0000-000000000005', 'a0000000-0000-0000-0000-000000000001', 'Karimnagar', 'KRM'),
    ('a1000000-0000-0000-0000-000000000006', 'a0000000-0000-0000-0000-000000000001', 'Nizamabad', 'NZB');

insert into public.schools (id, organisation_id, district_id, name, code) values
    ('a2000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001', 'a1000000-0000-0000-0000-000000000001', 'Demo Government High School A', 'HYD-001'),
    ('a2000000-0000-0000-0000-000000000002', 'a0000000-0000-0000-0000-000000000001', 'a1000000-0000-0000-0000-000000000001', 'Demo Model School B', 'HYD-002'),
    ('a2000000-0000-0000-0000-000000000003', 'a0000000-0000-0000-0000-000000000001', 'a1000000-0000-0000-0000-000000000002', 'Demo ZP High School C', 'RR-001'),
    ('a2000000-0000-0000-0000-000000000004', 'a0000000-0000-0000-0000-000000000001', 'a1000000-0000-0000-0000-000000000003', 'Demo Public School D', 'MDL-001'),
    ('a2000000-0000-0000-0000-000000000005', 'a0000000-0000-0000-0000-000000000001', 'a1000000-0000-0000-0000-000000000005', 'Demo Residential School E', 'KRM-001');

insert into public.units (id, organisation_id, district_id, school_id, name, code) values
    ('a3000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001', 'a1000000-0000-0000-0000-000000000001', 'a2000000-0000-0000-0000-000000000001', 'Scout Troop 1', 'HYD-001-S1'),
    ('a3000000-0000-0000-0000-000000000002', 'a0000000-0000-0000-0000-000000000001', 'a1000000-0000-0000-0000-000000000001', 'a2000000-0000-0000-0000-000000000001', 'Guide Company 1', 'HYD-001-G1'),
    ('a3000000-0000-0000-0000-000000000003', 'a0000000-0000-0000-0000-000000000001', 'a1000000-0000-0000-0000-000000000001', 'a2000000-0000-0000-0000-000000000002', 'Scout Troop 1', 'HYD-002-S1'),
    ('a3000000-0000-0000-0000-000000000004', 'a0000000-0000-0000-0000-000000000001', 'a1000000-0000-0000-0000-000000000002', 'a2000000-0000-0000-0000-000000000003', 'Guide Company 1', 'RR-001-G1'),
    ('a3000000-0000-0000-0000-000000000005', 'a0000000-0000-0000-0000-000000000001', 'a1000000-0000-0000-0000-000000000005', 'a2000000-0000-0000-0000-000000000005', 'Scout Troop 1', 'KRM-001-S1');

-- Unit wings (added with the school master migration).
update public.units set wing = case when code like '%-S%' then 'scouts' else 'guides' end
where organisation_id = 'a0000000-0000-0000-0000-000000000001';

-- Demo syllabus requirements for LOCAL TESTING ONLY. The real requirements of
-- each level must come from HSGA and are entered by the Super Admin.
insert into public.training_requirements (organisation_id, level_id, category, title, mandatory, requires_approval, sequence)
select l.organisation_id, l.id, r.category, r.title, r.mandatory, r.requires_approval, r.sequence
from public.training_levels as l
join (values
    ('PRAVESHIKA', 'scouting_knowledge', 'Demo: promise, law and motto', true, false, 1),
    ('PRAVESHIKA', 'knots_lashings', 'Demo: four basic knots', true, false, 2),
    ('PRAVESHIKA', 'first_aid', 'Demo: basic first aid', true, true, 3),
    ('PRAVESHIKA', 'exercise_yoga', 'Demo: daily exercise log', false, false, 4),
    ('KOMAL_PAD', 'pioneering', 'Demo: simple lashings', true, false, 1),
    ('KOMAL_PAD', 'hikes', 'Demo: day hike with report', true, true, 2)
) as r (level_code, category, title, mandatory, requires_approval, sequence)
  on r.level_code = l.code
where l.organisation_id = 'a0000000-0000-0000-0000-000000000001';
