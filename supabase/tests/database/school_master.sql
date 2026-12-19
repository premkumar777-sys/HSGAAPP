begin;

create extension if not exists pgtap with schema extensions;

select extensions.plan(25);

-- Synthetic fixtures only.
insert into auth.users (id, email, raw_app_meta_data, raw_user_meta_data)
values
    ('13000000-0000-0000-0000-000000000001', 'admin@school-master.test.invalid', '{}', '{}'),
    ('13000000-0000-0000-0000-000000000002', 'district@school-master.test.invalid', '{}', '{}'),
    ('13000000-0000-0000-0000-000000000003', 'coordinator@school-master.test.invalid', '{}', '{}'),
    ('13000000-0000-0000-0000-000000000004', 'scoutmaster@school-master.test.invalid', '{}', '{}');

insert into public.organisations (id, name, code) values
    ('23000000-0000-0000-0000-000000000001', 'Fictional Organisation A', 'SM-A');

insert into public.districts (id, organisation_id, name, code) values
    ('33000000-0000-0000-0000-000000000001', '23000000-0000-0000-0000-000000000001', 'District A1', 'A1'),
    ('33000000-0000-0000-0000-000000000002', '23000000-0000-0000-0000-000000000001', 'District A2', 'A2');

insert into public.schools (id, organisation_id, district_id, name, code) values
    ('43000000-0000-0000-0000-000000000001', '23000000-0000-0000-0000-000000000001', '33000000-0000-0000-0000-000000000001', 'School A1-1', 'S11'),
    ('43000000-0000-0000-0000-000000000002', '23000000-0000-0000-0000-000000000001', '33000000-0000-0000-0000-000000000002', 'School A2-1', 'S21');

insert into public.units (id, organisation_id, district_id, school_id, name, code) values
    ('53000000-0000-0000-0000-000000000001', '23000000-0000-0000-0000-000000000001', '33000000-0000-0000-0000-000000000001', '43000000-0000-0000-0000-000000000001', 'Unit A1-1-1', 'U111');

insert into public.user_assignments (user_id, role_id, organisation_id)
select '13000000-0000-0000-0000-000000000001', id, '23000000-0000-0000-0000-000000000001'
from public.roles where code = 'super_admin';

insert into public.user_assignments (user_id, role_id, organisation_id, district_id)
select '13000000-0000-0000-0000-000000000002', id,
       '23000000-0000-0000-0000-000000000001', '33000000-0000-0000-0000-000000000001'
from public.roles where code = 'district_official';

insert into public.user_assignments (user_id, role_id, organisation_id, district_id, school_id)
select '13000000-0000-0000-0000-000000000003', id,
       '23000000-0000-0000-0000-000000000001', '33000000-0000-0000-0000-000000000001',
       '43000000-0000-0000-0000-000000000001'
from public.roles where code = 'school_coordinator';

insert into public.user_assignments (user_id, role_id, organisation_id, district_id, school_id, unit_id)
select '13000000-0000-0000-0000-000000000004', id,
       '23000000-0000-0000-0000-000000000001', '33000000-0000-0000-0000-000000000001',
       '43000000-0000-0000-0000-000000000001', '53000000-0000-0000-0000-000000000001'
from public.roles where code = 'scout_master';

-- ---------------------------------------------------------------------------
-- Direct table writes stay closed
-- ---------------------------------------------------------------------------

set local role authenticated;
select set_config('request.jwt.claim.sub', '13000000-0000-0000-0000-000000000001', true);
select set_config('request.jwt.claims',
    '{"sub":"13000000-0000-0000-0000-000000000001","role":"authenticated"}', true);

select extensions.throws_ok(
    $$update public.schools set name = 'Direct edit' where code = 'S11'$$,
    '42501', null,
    'even a Super Admin cannot update schools directly (functions only)'
);

-- ---------------------------------------------------------------------------
-- District Official (district A1)
-- ---------------------------------------------------------------------------

reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub', '13000000-0000-0000-0000-000000000002', true);
select set_config('request.jwt.claims',
    '{"sub":"13000000-0000-0000-0000-000000000002","role":"authenticated"}', true);

select extensions.lives_ok(
    $$select public.create_school('23000000-0000-0000-0000-000000000001',
        '33000000-0000-0000-0000-000000000001',
        '{"name":"  New School ","code":"s13","pin_code":"500001","udise_code":"36123456789"}')$$,
    'District Official can add a school in their district'
);
select extensions.is(
    (select status || '|' || coalesce(hsgauid, 'none') || '|' || code || '|' || name
       from public.schools where code = 'S13'),
    'pending|none|S13|New School',
    'a new school is pending, has no HSGAUID, and its name/code are cleaned'
);
select extensions.throws_ok(
    $$select public.create_school('23000000-0000-0000-0000-000000000001',
        '33000000-0000-0000-0000-000000000002', '{"name":"Other","code":"X1"}')$$,
    '42501', null,
    'District Official cannot add a school in another district'
);
select extensions.throws_ok(
    $$select public.approve_school('43000000-0000-0000-0000-000000000001')$$,
    '42501', null,
    'District Official cannot approve schools'
);
select extensions.throws_ok(
    $$select public.create_district('23000000-0000-0000-0000-000000000001', 'D', 'D9')$$,
    '42501', null,
    'District Official cannot create districts'
);
select extensions.throws_ok(
    $$select public.create_school('23000000-0000-0000-0000-000000000001',
        '33000000-0000-0000-0000-000000000001', '{"name":"Bad PIN","code":"S14","pin_code":"12"}')$$,
    '23514', null,
    'an invalid PIN code is rejected'
);
select extensions.throws_ok(
    $$select public.create_school('23000000-0000-0000-0000-000000000001',
        '33000000-0000-0000-0000-000000000001', '{"name":"Dup","code":"S11"}')$$,
    '23505', null,
    'a duplicate school code in the same district is rejected'
);
select extensions.throws_ok(
    $$select public.create_school('23000000-0000-0000-0000-000000000001',
        '33000000-0000-0000-0000-000000000001', '{"name":"Half","code":"S15","latitude":"17.4"}')$$,
    '23514', null,
    'latitude without longitude is rejected'
);

-- ---------------------------------------------------------------------------
-- School Coordinator (school A1-1)
-- ---------------------------------------------------------------------------

reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub', '13000000-0000-0000-0000-000000000003', true);
select set_config('request.jwt.claims',
    '{"sub":"13000000-0000-0000-0000-000000000003","role":"authenticated"}', true);

select extensions.throws_ok(
    $$select public.create_school('23000000-0000-0000-0000-000000000001',
        '33000000-0000-0000-0000-000000000001', '{"name":"Sneaky","code":"S16"}')$$,
    '42501', null,
    'School Coordinator cannot add schools, even in their own district'
);
select extensions.lives_ok(
    $$select public.update_school('43000000-0000-0000-0000-000000000001',
        '{"name":"School A1-1","code":"S11","principal_name":"Fictional Principal",
          "latitude":"17.385","longitude":"78.4867","attendance_radius_m":"100"}')$$,
    'School Coordinator can edit their own school profile'
);
select extensions.throws_ok(
    $$select public.update_school('43000000-0000-0000-0000-000000000002',
        '{"name":"Hijack","code":"S21"}')$$,
    '42501', null,
    'School Coordinator cannot edit another school'
);
select extensions.lives_ok(
    $$select public.create_unit('43000000-0000-0000-0000-000000000001', 'Guide Company 1', 'g1', 'guides')$$,
    'School Coordinator can add a unit to their school'
);
select extensions.throws_ok(
    $$select public.create_unit('43000000-0000-0000-0000-000000000001', 'Bad wing', 'B1', 'rovers')$$,
    '23514', null,
    'an unknown unit wing is rejected'
);

-- ---------------------------------------------------------------------------
-- Scout Master (unit): no management rights
-- ---------------------------------------------------------------------------

reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub', '13000000-0000-0000-0000-000000000004', true);
select set_config('request.jwt.claims',
    '{"sub":"13000000-0000-0000-0000-000000000004","role":"authenticated"}', true);

select extensions.throws_ok(
    $$select public.update_unit('53000000-0000-0000-0000-000000000001', 'Renamed', 'U111', 'scouts')$$,
    '42501', null,
    'Scout Master cannot edit units'
);
select extensions.throws_ok(
    $$select public.update_school('43000000-0000-0000-0000-000000000001',
        '{"name":"Renamed","code":"S11"}')$$,
    '42501', null,
    'Scout Master cannot edit their school'
);

-- ---------------------------------------------------------------------------
-- Super Admin: approval, districts, audit trail
-- ---------------------------------------------------------------------------

reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub', '13000000-0000-0000-0000-000000000001', true);
select set_config('request.jwt.claims',
    '{"sub":"13000000-0000-0000-0000-000000000001","role":"authenticated"}', true);

select extensions.matches(
    public.approve_school('43000000-0000-0000-0000-000000000001'),
    '^HSGA-TG-S-[0-9]{6}$',
    'approving a school issues an HSGAUID'
);
select extensions.throws_ok(
    $$select public.approve_school('43000000-0000-0000-0000-000000000001')$$,
    '22023', null,
    'a school cannot be approved twice'
);
select extensions.isnt(
    public.approve_school('43000000-0000-0000-0000-000000000002'),
    (select hsgauid from public.schools where id = '43000000-0000-0000-0000-000000000001'),
    'every approved school gets a different HSGAUID'
);
select extensions.lives_ok(
    $$select public.update_school('43000000-0000-0000-0000-000000000001',
        '{"name":"School A1-1","code":"S11","principal_name":"Fictional Principal",
          "latitude":"17.385","longitude":"78.4867","attendance_radius_m":"100",
          "hsgauid":"HACKED","status":"pending"}')$$,
    'extra keys in an update are ignored'
);
select extensions.is(
    (select status || '|' || (hsgauid like 'HSGA-TG-S-%')::text
       from public.schools where id = '43000000-0000-0000-0000-000000000001'),
    'approved|true',
    'status and HSGAUID cannot be changed through update_school'
);
select extensions.lives_ok(
    $$select public.create_district('23000000-0000-0000-0000-000000000001', 'District A3', 'a3')$$,
    'Super Admin can create a district'
);

reset role;
select extensions.is(
    (select details from public.audit_events
      where action = 'school.updated' and entity_id = '43000000-0000-0000-0000-000000000001'),
    '{"old": {"latitude": null, "longitude": null, "principal_name": null, "attendance_radius_m": null},
      "new": {"latitude": 17.385, "longitude": 78.4867, "principal_name": "Fictional Principal", "attendance_radius_m": 100}}'::jsonb,
    'a school edit is audited with old and new values of the changed fields only'
);
select extensions.is(
    (select count(*)::integer from public.audit_events
      where action = 'school.updated' and entity_id = '43000000-0000-0000-0000-000000000001'),
    1,
    'an update that changes nothing writes no audit event'
);
select extensions.results_eq(
    $$select action from public.audit_events
      where organisation_id = '23000000-0000-0000-0000-000000000001'
        and action in ('school.created', 'school.approved', 'unit.created', 'district.created')
      order by action$$,
    $$values ('district.created'), ('school.approved'), ('school.approved'), ('school.created'), ('unit.created')$$,
    'creates and approvals are audited'
);

select * from extensions.finish();
rollback;
