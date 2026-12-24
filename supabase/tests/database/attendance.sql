begin;

create extension if not exists pgtap with schema extensions;

select extensions.plan(56);

-- Leaders' check-ins (migration 20261224090000). Synthetic fixtures only.
insert into auth.users (id, email, raw_app_meta_data, raw_user_meta_data) values
    ('15000000-0000-0000-0000-000000000001', 'sm1@attendance.test.invalid', '{}', '{}'),
    ('15000000-0000-0000-0000-000000000002', 'gc@attendance.test.invalid', '{}', '{}'),
    ('15000000-0000-0000-0000-000000000003', 'coord@attendance.test.invalid', '{}', '{}'),
    ('15000000-0000-0000-0000-000000000004', 'state@attendance.test.invalid', '{}', '{}'),
    ('15000000-0000-0000-0000-000000000005', 'admin@attendance.test.invalid', '{}', '{}'),
    ('15000000-0000-0000-0000-000000000006', 'sm-other@attendance.test.invalid', '{}', '{}'),
    ('15000000-0000-0000-0000-000000000007', 'coord-other@attendance.test.invalid', '{}', '{}'),
    ('15000000-0000-0000-0000-000000000008', 'district@attendance.test.invalid', '{}', '{}'),
    ('15000000-0000-0000-0000-000000000009', 'treasurer@attendance.test.invalid', '{}', '{}'),
    ('15000000-0000-0000-0000-00000000000a', 'other-org@attendance.test.invalid', '{}', '{}');

update public.profiles set display_name = v.name
from (values ('15000000-0000-0000-0000-000000000001'::uuid, 'Leader One'),
             ('15000000-0000-0000-0000-000000000002'::uuid, 'Leader Two'),
             ('15000000-0000-0000-0000-000000000006'::uuid, 'Leader Six')) as v (id, name)
where profiles.id = v.id;

insert into public.organisations (id, name, code) values
    ('25000000-0000-0000-0000-000000000001', 'Fictional Organisation T', 'ATT-A'),
    ('25000000-0000-0000-0000-000000000002', 'Fictional Organisation U', 'ATT-B');
insert into public.districts (id, organisation_id, name, code) values
    ('35000000-0000-0000-0000-000000000001', '25000000-0000-0000-0000-000000000001', 'District T1', 'T1');
insert into public.schools (id, organisation_id, district_id, name, code, latitude, longitude, attendance_radius_m) values
    ('45000000-0000-0000-0000-000000000001', '25000000-0000-0000-0000-000000000001',
     '35000000-0000-0000-0000-000000000001', 'School T1-1', 'ST11', 17.385000, 78.486700, null),
    ('45000000-0000-0000-0000-000000000002', '25000000-0000-0000-0000-000000000001',
     '35000000-0000-0000-0000-000000000001', 'School T1-2', 'ST12', null, null, null);
insert into public.units (id, organisation_id, district_id, school_id, name, code, wing) values
    ('55000000-0000-0000-0000-000000000001', '25000000-0000-0000-0000-000000000001', '35000000-0000-0000-0000-000000000001',
     '45000000-0000-0000-0000-000000000001', 'Unit T One', 'TU1', 'scouts'),
    ('55000000-0000-0000-0000-000000000002', '25000000-0000-0000-0000-000000000001', '35000000-0000-0000-0000-000000000001',
     '45000000-0000-0000-0000-000000000001', 'Unit T Two', 'TU2', 'guides'),
    ('55000000-0000-0000-0000-000000000003', '25000000-0000-0000-0000-000000000001', '35000000-0000-0000-0000-000000000001',
     '45000000-0000-0000-0000-000000000002', 'Unit T Three', 'TU3', 'scouts');

insert into public.user_assignments (user_id, role_id, organisation_id, district_id, school_id, unit_id)
select ('15000000-0000-0000-0000-00000000000' || v.n)::uuid, r.id, ('25000000-0000-0000-0000-00000000000' || v.org)::uuid,
       case when v.scope <> 'org' then '35000000-0000-0000-0000-000000000001'::uuid end,
       ('45000000-0000-0000-0000-00000000000' || v.school)::uuid, ('55000000-0000-0000-0000-00000000000' || v.unit)::uuid
from (values ('1', 'scout_master', '1', 'unit', '1', '1'), ('2', 'guide_captain', '1', 'unit', '1', '2'),
             ('3', 'school_coordinator', '1', 'school', '1', null), ('4', 'state_official', '1', 'org', null, null),
             ('5', 'super_admin', '1', 'org', null, null), ('6', 'scout_master', '1', 'unit', '2', '3'),
             ('7', 'school_coordinator', '1', 'school', '2', null), ('8', 'district_official', '1', 'district', null, null),
             ('9', 'treasurer', '1', 'org', null, null), ('a', 'super_admin', '2', 'org', null, null))
     as v (n, role, org, scope, school, unit)
join public.roles as r on r.code = v.role;

create function pg_temp.act_as(p_n text) returns void language sql as $$
    select set_config('request.jwt.claim.sub', '15000000-0000-0000-0000-00000000000' || p_n, true),
           set_config('request.jwt.claims', json_build_object(
               'sub', '15000000-0000-0000-0000-00000000000' || p_n, 'role', 'authenticated')::text, true);
$$;
create function pg_temp.today() returns date language sql as $$ select (now() at time zone 'Asia/Kolkata')::date; $$;
create function pg_temp.sch(p_n text) returns uuid language sql as $$ select ('45000000-0000-0000-0000-00000000000' || p_n)::uuid; $$;
-- About 15 m from School T1-1, and about 1.1 km away.
create function pg_temp.inside() returns jsonb language sql as $$
    select '{"latitude": 17.3851, "longitude": 78.4868, "accuracy_m": 8, "device_time": "2020-01-01T09:00:00+05:30", "device_info": "test", "mocked": false}'::jsonb;
$$;
create function pg_temp.outside() returns jsonb language sql as $$
    select '{"latitude": 17.395, "longitude": 78.4867, "accuracy_m": 8}'::jsonb;
$$;
create function pg_temp.alerts() returns integer language sql as $$
    select count(*)::integer from public.notifications where kind = 'attendance_exception';
$$;
grant execute on all functions in schema pg_temp to authenticated;

-- Student attendance is gone --------------------------------------------------

select extensions.hasnt_table('public', 'attendance_sessions', 'student rolls are gone');
select extensions.hasnt_table('public', 'attendance_records', 'student marks are gone');
select extensions.hasnt_table('public', 'attendance_exceptions', 'their exceptions are gone');
select extensions.is_empty(
    $$select p.proname from pg_proc as p join pg_namespace as n on n.oid = p.pronamespace
      where n.nspname in ('public', 'private') and p.prosrc ~ 'attendance_(sessions|records|exceptions)|attendance\.(take|correct)'$$,
    'no function still uses them');
select extensions.set_eq(
    $$select r.code from public.role_permissions as rp join public.roles as r on r.id = rp.role_id
      join public.permissions as p on p.id = rp.permission_id where p.code = 'attendance.check_in'$$,
    array['scout_master', 'guide_captain', 'super_admin'], 'who holds the check-in permission');

set local role authenticated;

-- Before checking in ----------------------------------------------------------

select pg_temp.act_as('1');
select extensions.is(
    (select jsonb_agg(jsonb_build_array(s ->> 'school_name', s ->> 'unit_names', s ->> 'radius_m', s ->> 'geofence_mode', s -> 'today'))
     from jsonb_array_elements(public.check_in_context() -> 'schools') as s),
    '[["School T1-1", "Unit T One", "100", "warn", []]]'::jsonb,
    'a Scout Master sees their own school, the default radius and policy');
select pg_temp.act_as('3');
select extensions.is(public.check_in_context() -> 'schools', '[]'::jsonb, 'a School Coordinator has nothing to check in to');
select extensions.throws_ok($$select public.check_in(pg_temp.sch('1'), pg_temp.inside())$$, '42501', null,
    'and cannot check in');
select pg_temp.act_as('5');
select extensions.is(public.check_in_context() -> 'schools', '[]'::jsonb, 'nor does a Super Admin, who has no school');
select extensions.throws_ok($$select public.check_in(pg_temp.sch('1'), pg_temp.inside())$$, '42501', null,
    'a Super Admin cannot check in at a school');

-- Outside, then at the school --------------------------------------------------

select pg_temp.act_as('1');
select extensions.throws_ok($$select public.check_in(pg_temp.sch('2'), pg_temp.inside())$$, '42501',
    'You are not a leader at this school.', 'a leader cannot check in at another school');
select extensions.throws_ok($$select public.check_in(null, pg_temp.inside())$$, '42501', null, 'nor at no school');
select extensions.throws_ok($$select public.check_in(pg_temp.sch('1'), '{"latitude": "abc", "longitude": 78}')$$, '22023', null,
    'an unreadable location is refused');
select extensions.throws_ok($$select public.check_in(pg_temp.sch('1'), '{"latitude": "NaN", "longitude": 78}')$$, '22023', null,
    'so is one that is not a number');
select extensions.throws_ok($$select public.check_in(pg_temp.sch('1'), '{"latitude": 91, "longitude": 78}')$$, '22023', null,
    'or not on the map');

create temp table r1 as select public.check_in(pg_temp.sch('1'), pg_temp.outside()) as r;
select extensions.is((select r ->> 'geofence_result' || '|' || (r ->> 'proven') || '|' || (r ->> 'blocked') from r1),
    'outside|false|false', 'a check-in from outside is accepted but does not prove presence');
select extensions.ok((select (r ->> 'distance_m')::numeric between 1000 and 1200 from r1), 'the server works out the distance');
select extensions.is(public.check_in_context() -> 'month', '{"days_at_school": 0, "days_to_check": 1}'::jsonb,
    'the day waits to be checked');

create temp table r2 as select public.check_in(pg_temp.sch('1'), pg_temp.inside()) as r;
select extensions.is((select r ->> 'geofence_result' || '|' || (r ->> 'proven') || '|' || (r ->> 'already') from r2),
    'inside|true|false', 'they can check in again on reaching the school');
select extensions.is(public.check_in_context() -> 'month', '{"days_at_school": 1, "days_to_check": 0}'::jsonb,
    'one day at school, not two days');
create temp table r3 as select public.check_in(pg_temp.sch('1'), pg_temp.outside()) as r;
select extensions.is((select r3.r ->> 'already' || '|' || (r3.r ->> 'proven') || '|' || ((r3.r ->> 'checked_in_at') = (r2.r ->> 'checked_in_at'))::text
     from r3, r2), 'true|true|true', 'a third tap returns the same check-in');
select extensions.is((select count(*)::integer from public.leader_check_ins), 2, 'and adds nothing');
select extensions.ok((select bool_and(check_in_date = pg_temp.today() and checked_in_at = now()) from public.leader_check_ins),
    'the date and time are the server''s, not the phone''s');
select extensions.is((select user_name || '|' || unit_names from public.leader_check_ins where proven), 'Leader One|Unit T One',
    'the name and unit are kept with it');

-- It cannot be written any other way --------------------------------------------

select extensions.throws_ok($$insert into public.leader_check_ins (organisation_id) values (null)$$, '42501', null,
    'a leader cannot write a check-in directly');
select extensions.throws_ok($$update public.leader_check_ins set latitude = 1$$, '42501', null, 'nor change one');
select extensions.throws_ok($$delete from public.leader_check_ins$$, '42501', null, 'nor delete one');

-- Test location, no location, too many tries ------------------------------------

select pg_temp.act_as('2');
create temp table r4 as select public.check_in(pg_temp.sch('1'), pg_temp.inside() || '{"mocked": true}') as r;
select extensions.is((select r ->> 'geofence_result' || '|' || (r ->> 'proven') from r4), 'inside|false',
    'a test (mocked) location does not prove presence');
select extensions.is((public.check_in(pg_temp.sch('1'), null)) ->> 'geofence_result', 'no_location',
    'without a location it is accepted and marked');
select public.check_in(pg_temp.sch('1'), pg_temp.outside()) from generate_series(1, 8);
select extensions.throws_ok($$select public.check_in(pg_temp.sch('1'), pg_temp.inside())$$, '22023', null,
    'ten tries a day at most');
select extensions.is((select count(distinct user_id)::integer from public.leader_check_ins), 1,
    'a leader sees only their own check-ins');
select extensions.results_eq(
    $$select full_name, days_at_school, days_to_check from public.leader_attendance(pg_temp.today(), pg_temp.today())$$,
    $$values ('Leader Two'::text, 0, 1)$$, 'and only their own line in the report');

select pg_temp.act_as('6');
select extensions.is((public.check_in(pg_temp.sch('2'), pg_temp.inside())) ->> 'geofence_result', 'no_geofence',
    'a school without an approved location cannot be checked');

-- Who is told --------------------------------------------------------------------

select pg_temp.act_as('3');
select extensions.is(pg_temp.alerts(), 2, 'the coordinator is told once per leader, not once per try');
select extensions.is(
    (select title || ' / ' || link from public.notifications where kind = 'attendance_exception' and title like '%One'),
    'Check-in to look at: Leader One / /attendance?tab=check-ins', 'the alert names the leader and opens the list');
select extensions.matches(
    (select body from public.notifications where kind = 'attendance_exception' and title like '%One'),
    '^School T1-1, .* About 1[0-9]{3} m from the school \(limit 100 m\)\. It was accepted and marked\.$', 'and says why');
select pg_temp.act_as('8');
select extensions.is(pg_temp.alerts(), 2, 'the district official is told');
select pg_temp.act_as('5');
select extensions.is(pg_temp.alerts(), 2, 'and the Super Admin');
select pg_temp.act_as('4');
select extensions.is(pg_temp.alerts(), 0, 'a state official is not');
select pg_temp.act_as('7');
select extensions.is(pg_temp.alerts(), 0, 'nor the coordinator of another school');

-- What officials see ---------------------------------------------------------------

select extensions.is((select count(*)::integer from public.leader_check_ins), 1, 'a coordinator sees only their school''s check-ins');
select extensions.results_eq(
    $$select full_name, days_to_check from public.leader_attendance(pg_temp.today(), pg_temp.today())$$,
    $$values ('Leader Six'::text, 1)$$, 'and only their school''s leaders');
select pg_temp.act_as('4');
select extensions.results_eq(
    $$select full_name, unit_names, school_names, days_at_school, days_to_check
      from public.leader_attendance(pg_temp.today() - 30, pg_temp.today())$$,
    $$values ('Leader One'::text, 'Unit T One'::text, 'School T1-1'::text, 1, 0),
             ('Leader Two', 'Unit T Two', 'School T1-1', 0, 1), ('Leader Six', 'Unit T Three', 'School T1-2', 0, 1)$$,
    'a state official sees every leader');
select extensions.results_eq(
    $$select full_name, days_at_school, days_to_check, last_check_in_at from public.leader_attendance(pg_temp.today() - 9, pg_temp.today() - 1)
      where full_name = 'Leader One'$$,
    $$values ('Leader One'::text, 0, 0, null::timestamptz)$$, 'a leader who did not check in is still listed');
select extensions.throws_ok($$select * from public.leader_attendance(pg_temp.today(), pg_temp.today() - 1)$$, '22023', null,
    'the dates must be in order');
select pg_temp.act_as('9');
select extensions.throws_ok($$select * from public.leader_attendance(pg_temp.today(), pg_temp.today())$$, '42501', null,
    'a treasurer cannot see leaders'' attendance');
select extensions.is((select count(*)::integer from public.leader_check_ins), 0, 'nor the check-ins');
select pg_temp.act_as('a');
select extensions.is((select count(*)::integer from public.leader_check_ins), 0, 'another organisation sees none');
reset role;
set local role anon;
select extensions.throws_ok($$select public.check_in(pg_temp.sch('1'), null)$$, '42501', null, 'signed-out visitors cannot check in');
reset role;

-- Records outlive the account --------------------------------------------------------

select extensions.is((select count(*)::integer from public.audit_events where action = 'attendance.checked_in'
     and actor_user_id = '15000000-0000-0000-0000-000000000001'), 2, 'each check-in is in the audit log');
delete from auth.users where id = '15000000-0000-0000-0000-000000000001';
set local role authenticated;
select pg_temp.act_as('4');
select extensions.results_eq(
    $$select user_id is null, days_at_school, expected from public.leader_attendance(pg_temp.today(), pg_temp.today()) where full_name = 'Leader One'$$,
    $$values (true, 1, false)$$, 'a deleted leader''s attendance is kept under their name');

-- Policy: refuse outside the school area -----------------------------------------------

select extensions.throws_ok($$select public.update_attendance_settings('25000000-0000-0000-0000-000000000001', 'block', 200)$$,
    '42501', null, 'only a Super Admin changes the policy');
select pg_temp.act_as('5');
select extensions.lives_ok($$select public.update_attendance_settings('25000000-0000-0000-0000-000000000001', 'block', 200)$$,
    'a Super Admin sets "block" and a 200 m radius');
reset role;
delete from public.leader_check_ins;
set local role authenticated;
select pg_temp.act_as('2');
select extensions.is(
    (select r ->> 'blocked' || '|' || (r ->> 'radius_m') from (select public.check_in(pg_temp.sch('1'), pg_temp.outside()) as r) as x),
    'true|200', 'a check-in from outside is refused');
select extensions.is((public.check_in_context() -> 'month') || jsonb_build_object('tries', (select count(*) from public.leader_check_ins)),
    '{"days_at_school": 0, "days_to_check": 0, "tries": 1}'::jsonb, 'a refused try is kept but is not a day');
select extensions.ok((public.check_in(pg_temp.sch('1'), pg_temp.inside()) ->> 'proven')::boolean, 'and works from the school');

reset role;
select * from extensions.finish();
rollback;
