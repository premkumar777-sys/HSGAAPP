begin;

create extension if not exists pgtap with schema extensions;

select extensions.plan(24);

-- Synthetic fixtures only.
insert into auth.users (id, email, raw_app_meta_data, raw_user_meta_data) values
    ('17000000-0000-0000-0000-000000000001', 'sm@notify.test.invalid', '{}', '{}'),
    ('17000000-0000-0000-0000-000000000002', 'coord1@notify.test.invalid', '{}', '{}'),
    ('17000000-0000-0000-0000-000000000003', 'coord2@notify.test.invalid', '{}', '{}'),
    ('17000000-0000-0000-0000-000000000004', 'district@notify.test.invalid', '{}', '{}'),
    ('17000000-0000-0000-0000-000000000005', 'state@notify.test.invalid', '{}', '{}'),
    ('17000000-0000-0000-0000-000000000006', 'admin@notify.test.invalid', '{}', '{}'),
    ('17000000-0000-0000-0000-000000000007', 'banned@notify.test.invalid', '{}', '{}');

update auth.users set banned_until = now() + interval '1 day'
where id = '17000000-0000-0000-0000-000000000007';
update public.profiles set display_name = 'Leader N' where id = '17000000-0000-0000-0000-000000000001';

insert into public.organisations (id, name, code) values
    ('27000000-0000-0000-0000-000000000001', 'Fictional Organisation N', 'NTF-A');
insert into public.districts (id, organisation_id, name, code) values
    ('37000000-0000-0000-0000-000000000001', '27000000-0000-0000-0000-000000000001', 'District N1', 'N1');
insert into public.schools (id, organisation_id, district_id, name, code, latitude, longitude, attendance_radius_m) values
    ('47000000-0000-0000-0000-000000000001', '27000000-0000-0000-0000-000000000001',
     '37000000-0000-0000-0000-000000000001', 'School N1-1', 'SN11', 17.385000, 78.486700, 100),
    ('47000000-0000-0000-0000-000000000002', '27000000-0000-0000-0000-000000000001',
     '37000000-0000-0000-0000-000000000001', 'School N1-2', 'SN12', 17.500000, 78.500000, 100);
insert into public.units (id, organisation_id, district_id, school_id, name, code, wing) values
    ('57000000-0000-0000-0000-000000000001', '27000000-0000-0000-0000-000000000001', '37000000-0000-0000-0000-000000000001',
     '47000000-0000-0000-0000-000000000001', 'Unit N One', 'NU1', 'scouts'),
    ('57000000-0000-0000-0000-000000000002', '27000000-0000-0000-0000-000000000001', '37000000-0000-0000-0000-000000000001',
     '47000000-0000-0000-0000-000000000002', 'Unit N Two', 'NU2', 'guides');

insert into public.members (id, organisation_id, district_id, school_id, unit_id, member_code,
                            full_name, gender, date_of_birth, consent_given_by, status) values
    ('67000000-0000-0000-0000-000000000001', '27000000-0000-0000-0000-000000000001', '37000000-0000-0000-0000-000000000001',
     '47000000-0000-0000-0000-000000000001', '57000000-0000-0000-0000-000000000001', 'N-A', 'Member NA', 'male', '2013-01-01', 'guardian', 'active'),
    ('67000000-0000-0000-0000-000000000002', '27000000-0000-0000-0000-000000000001', '37000000-0000-0000-0000-000000000001',
     '47000000-0000-0000-0000-000000000002', '57000000-0000-0000-0000-000000000002', 'N-B', 'Member NB', 'female', '2013-01-01', 'guardian', 'active');

insert into public.user_assignments (user_id, role_id, organisation_id, district_id, school_id, unit_id)
select '17000000-0000-0000-0000-000000000001', id, '27000000-0000-0000-0000-000000000001', '37000000-0000-0000-0000-000000000001',
       '47000000-0000-0000-0000-000000000001', '57000000-0000-0000-0000-000000000001'
from public.roles where code = 'scout_master';
insert into public.user_assignments (user_id, role_id, organisation_id, district_id, school_id)
select '17000000-0000-0000-0000-000000000002', id, '27000000-0000-0000-0000-000000000001', '37000000-0000-0000-0000-000000000001',
       '47000000-0000-0000-0000-000000000001'
from public.roles where code = 'school_coordinator';
insert into public.user_assignments (user_id, role_id, organisation_id, district_id, school_id)
select '17000000-0000-0000-0000-000000000003', id, '27000000-0000-0000-0000-000000000001', '37000000-0000-0000-0000-000000000001',
       '47000000-0000-0000-0000-000000000002'
from public.roles where code = 'school_coordinator';
insert into public.user_assignments (user_id, role_id, organisation_id, district_id)
select u, id, '27000000-0000-0000-0000-000000000001', '37000000-0000-0000-0000-000000000001'
from public.roles,
     unnest(array['17000000-0000-0000-0000-000000000004', '17000000-0000-0000-0000-000000000007']::uuid[]) as u
where code = 'district_official';
insert into public.user_assignments (user_id, role_id, organisation_id)
select '17000000-0000-0000-0000-000000000005', id, '27000000-0000-0000-0000-000000000001'
from public.roles where code = 'state_official';
insert into public.user_assignments (user_id, role_id, organisation_id)
select '17000000-0000-0000-0000-000000000006', id, '27000000-0000-0000-0000-000000000001'
from public.roles where code = 'super_admin';

create function pg_temp.act_as(p_user uuid) returns void language sql as $$
    select set_config('request.jwt.claim.sub', p_user::text, true),
           set_config('request.jwt.claims',
               json_build_object('sub', p_user, 'role', 'authenticated')::text, true);
$$;

create function pg_temp.today() returns date language sql as $$
    select (now() at time zone 'Asia/Kolkata')::date;
$$;

-- About 1.1 km north of School N1-1.
create function pg_temp.outside() returns jsonb language sql as $$
    select '{"latitude": 17.395, "longitude": 78.4867, "accuracy_m": 8, "mocked": true}'::jsonb;
$$;

create function pg_temp.roll() returns jsonb language sql as $$
    select '[{"member_id": "67000000-0000-0000-0000-000000000001", "status": "present"}]'::jsonb;
$$;

create function pg_temp.unread() returns integer language sql as $$
    select count(*)::integer from public.notifications where read_at is null;
$$;

set local role authenticated;

-- ---------------------------------------------------------------------------
-- A flagged roll (warn mode) notifies those who can correct it there
-- ---------------------------------------------------------------------------

select pg_temp.act_as('17000000-0000-0000-0000-000000000001');
select extensions.is(
    (select r ->> 'geofence_result'
     from public.submit_attendance('57000000-0000-0000-0000-000000000001', pg_temp.today(), null,
          pg_temp.roll(), pg_temp.outside()) as r),
    'outside',
    'the leader submits a roll from outside the school area');
select extensions.is(pg_temp.unread(), 0, 'the leader is not notified about their own roll');

select pg_temp.act_as('17000000-0000-0000-0000-000000000002');
select extensions.is(pg_temp.unread(), 1, 'the coordinator of that school is notified');
select extensions.results_eq(
    $$select kind, title, link from public.notifications$$,
    $$select 'attendance_exception'::text, 'Roll flagged: Unit N One'::text,
             '/attendance/' || (select id from public.attendance_sessions
                                where unit_id = '57000000-0000-0000-0000-000000000001')::text$$,
    'the notification names the unit and links to the roll');
select extensions.matches(
    (select body from public.notifications),
    '^School N1-1, .*Leader N was about 1[0-9]{3} m from the school \(limit 100 m\), and the phone reported a test \(mocked\) location\. The roll was accepted and flagged\.$',
    'the notification says who, how far and that the location was mocked');

select pg_temp.act_as('17000000-0000-0000-0000-000000000003');
select extensions.is(pg_temp.unread(), 0, 'the coordinator of another school is not notified');
select pg_temp.act_as('17000000-0000-0000-0000-000000000004');
select extensions.is(pg_temp.unread(), 1, 'the district official is notified');
select pg_temp.act_as('17000000-0000-0000-0000-000000000005');
select extensions.is(pg_temp.unread(), 0, 'a state official (who cannot correct attendance) is not notified');
select pg_temp.act_as('17000000-0000-0000-0000-000000000006');
select extensions.is(pg_temp.unread(), 1, 'the super admin is notified');

-- ---------------------------------------------------------------------------
-- A refused roll (block mode)
-- ---------------------------------------------------------------------------

select public.update_attendance_settings('27000000-0000-0000-0000-000000000001', 'block', 100, 2);
select pg_temp.act_as('17000000-0000-0000-0000-000000000001');
select extensions.is(
    (select r ->> 'blocked'
     from public.submit_attendance('57000000-0000-0000-0000-000000000001', pg_temp.today() - 1, null,
          pg_temp.roll(), pg_temp.outside()) as r),
    'true',
    'in block mode the roll from outside is refused');

select pg_temp.act_as('17000000-0000-0000-0000-000000000002');
select extensions.results_eq(
    $$select title, link like '/attendance/%' from public.notifications order by title$$,
    $$values ('Roll flagged: Unit N One'::text, true), ('Roll refused: Unit N One', false)$$,
    'a refused roll is notified and links to the exceptions list (no roll was saved)');
select extensions.is(pg_temp.unread(), 2, 'the coordinator now has two unread notifications');

-- ---------------------------------------------------------------------------
-- Users can only read and mark their own; nobody writes directly
-- ---------------------------------------------------------------------------

select extensions.throws_ok(
    $$insert into public.notifications (organisation_id, user_id, kind, title, body)
      values ('27000000-0000-0000-0000-000000000001', '17000000-0000-0000-0000-000000000003',
              'attendance_exception', 'Fake', 'Fake')$$,
    '42501', null, 'notifications cannot be written directly');
select extensions.throws_ok(
    $$update public.notifications set read_at = now()$$,
    '42501', null, 'notifications cannot be updated directly');

-- The district official's notification id, read as the coordinator: not visible, so not markable.
select extensions.is(
    public.mark_notifications_read(array(
        select n.id from public.notifications as n where n.user_id = '17000000-0000-0000-0000-000000000004')),
    0,
    'nobody can see another user''s notifications');

select extensions.is(
    public.mark_notifications_read(array(
        select id from public.notifications order by created_at, title limit 1)),
    1,
    'a user marks one of their notifications read');
select extensions.is(pg_temp.unread(), 1, 'one unread notification is left');
select extensions.is(public.mark_notifications_read(), 1, 'mark all read marks the rest');
select extensions.is(public.mark_notifications_read(), 0, 'marking again changes nothing');

select pg_temp.act_as('17000000-0000-0000-0000-000000000004');
select extensions.is(pg_temp.unread(), 2, 'the district official''s notifications are untouched');

-- ---------------------------------------------------------------------------
-- Today's attendance by unit
-- ---------------------------------------------------------------------------

select extensions.results_eq(
    $$select unit_name, active_members, session_id is not null, geofence_result from public.attendance_today()$$,
    $$values ('Unit N Two'::text, 1, false, null::text), ('Unit N One', 1, true, 'outside')$$,
    'the district official sees both units, those not yet submitted first');

select pg_temp.act_as('17000000-0000-0000-0000-000000000003');
select extensions.results_eq(
    $$select unit_name, session_id is not null from public.attendance_today()$$,
    $$values ('Unit N Two'::text, false)$$,
    'a school coordinator sees only their school''s units');

select pg_temp.act_as('17000000-0000-0000-0000-000000000001');
select extensions.results_eq(
    $$select unit_name, session_id is not null from public.attendance_today()$$,
    $$values ('Unit N One'::text, true)$$,
    'a scout master sees only their unit');

-- ---------------------------------------------------------------------------
-- Inactive accounts are never notified
-- ---------------------------------------------------------------------------

reset role;
select extensions.is(
    (select count(*)::integer from public.notifications where user_id = '17000000-0000-0000-0000-000000000007'),
    0,
    'a banned account is not notified');

select * from extensions.finish();
rollback;
