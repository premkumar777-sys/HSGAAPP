begin;

create extension if not exists pgtap with schema extensions;

select extensions.plan(36);

-- Synthetic fixtures only.
insert into auth.users (id, email, raw_app_meta_data, raw_user_meta_data) values
    ('15000000-0000-0000-0000-000000000001', 'sm1@attendance.test.invalid', '{}', '{}'),
    ('15000000-0000-0000-0000-000000000002', 'sm2@attendance.test.invalid', '{}', '{}'),
    ('15000000-0000-0000-0000-000000000003', 'coord@attendance.test.invalid', '{}', '{}'),
    ('15000000-0000-0000-0000-000000000004', 'state@attendance.test.invalid', '{}', '{}'),
    ('15000000-0000-0000-0000-000000000005', 'admin@attendance.test.invalid', '{}', '{}');

update public.profiles set display_name = 'Leader One' where id = '15000000-0000-0000-0000-000000000001';
update public.profiles set display_name = 'Coordinator T' where id = '15000000-0000-0000-0000-000000000003';

insert into public.organisations (id, name, code) values
    ('25000000-0000-0000-0000-000000000001', 'Fictional Organisation T', 'ATT-A');
insert into public.districts (id, organisation_id, name, code) values
    ('35000000-0000-0000-0000-000000000001', '25000000-0000-0000-0000-000000000001', 'District T1', 'T1');
insert into public.schools (id, organisation_id, district_id, name, code, latitude, longitude, attendance_radius_m) values
    ('45000000-0000-0000-0000-000000000001', '25000000-0000-0000-0000-000000000001',
     '35000000-0000-0000-0000-000000000001', 'School T1-1', 'ST11', 17.385000, 78.486700, 100);
insert into public.units (id, organisation_id, district_id, school_id, name, code, wing) values
    ('55000000-0000-0000-0000-000000000001', '25000000-0000-0000-0000-000000000001', '35000000-0000-0000-0000-000000000001',
     '45000000-0000-0000-0000-000000000001', 'Unit T One', 'TU1', 'scouts'),
    ('55000000-0000-0000-0000-000000000002', '25000000-0000-0000-0000-000000000001', '35000000-0000-0000-0000-000000000001',
     '45000000-0000-0000-0000-000000000001', 'Unit T Two', 'TU2', 'guides');

insert into public.members (id, organisation_id, district_id, school_id, unit_id, member_code,
                            full_name, gender, date_of_birth, consent_given_by, status) values
    ('65000000-0000-0000-0000-000000000001', '25000000-0000-0000-0000-000000000001', '35000000-0000-0000-0000-000000000001',
     '45000000-0000-0000-0000-000000000001', '55000000-0000-0000-0000-000000000001', 'T-A', 'Member A', 'male', '2013-01-01', 'guardian', 'active'),
    ('65000000-0000-0000-0000-000000000002', '25000000-0000-0000-0000-000000000001', '35000000-0000-0000-0000-000000000001',
     '45000000-0000-0000-0000-000000000001', '55000000-0000-0000-0000-000000000001', 'T-B', 'Member B', 'male', '2013-01-01', 'guardian', 'active'),
    ('65000000-0000-0000-0000-000000000003', '25000000-0000-0000-0000-000000000001', '35000000-0000-0000-0000-000000000001',
     '45000000-0000-0000-0000-000000000001', '55000000-0000-0000-0000-000000000001', 'T-C', 'Member C (left)', 'male', '2013-01-01', 'guardian', 'inactive'),
    ('65000000-0000-0000-0000-000000000004', '25000000-0000-0000-0000-000000000001', '35000000-0000-0000-0000-000000000001',
     '45000000-0000-0000-0000-000000000001', '55000000-0000-0000-0000-000000000002', 'T-D', 'Member D', 'female', '2013-01-01', 'guardian', 'active');

insert into public.user_assignments (user_id, role_id, organisation_id, district_id, school_id, unit_id)
select '15000000-0000-0000-0000-000000000001', id, '25000000-0000-0000-0000-000000000001', '35000000-0000-0000-0000-000000000001',
       '45000000-0000-0000-0000-000000000001', '55000000-0000-0000-0000-000000000001'
from public.roles where code = 'scout_master';
insert into public.user_assignments (user_id, role_id, organisation_id, district_id, school_id, unit_id)
select '15000000-0000-0000-0000-000000000002', id, '25000000-0000-0000-0000-000000000001', '35000000-0000-0000-0000-000000000001',
       '45000000-0000-0000-0000-000000000001', '55000000-0000-0000-0000-000000000002'
from public.roles where code = 'guide_captain';
insert into public.user_assignments (user_id, role_id, organisation_id, district_id, school_id)
select '15000000-0000-0000-0000-000000000003', id, '25000000-0000-0000-0000-000000000001', '35000000-0000-0000-0000-000000000001',
       '45000000-0000-0000-0000-000000000001'
from public.roles where code = 'school_coordinator';
insert into public.user_assignments (user_id, role_id, organisation_id)
select '15000000-0000-0000-0000-000000000004', id, '25000000-0000-0000-0000-000000000001'
from public.roles where code = 'state_official';
insert into public.user_assignments (user_id, role_id, organisation_id)
select '15000000-0000-0000-0000-000000000005', id, '25000000-0000-0000-0000-000000000001'
from public.roles where code = 'super_admin';

create function pg_temp.act_as(p_user uuid) returns void language sql as $$
    select set_config('request.jwt.claim.sub', p_user::text, true),
           set_config('request.jwt.claims',
               json_build_object('sub', p_user, 'role', 'authenticated')::text, true);
$$;

create function pg_temp.today() returns date language sql as $$
    select (now() at time zone 'Asia/Kolkata')::date;
$$;

-- Roll helpers: both active members of Unit T One.
create function pg_temp.roll(a text, b text) returns jsonb language sql as $$
    select jsonb_build_array(
        jsonb_build_object('member_id', '65000000-0000-0000-0000-000000000001', 'status', a),
        jsonb_build_object('member_id', '65000000-0000-0000-0000-000000000002', 'status', b));
$$;

-- About 15 m from the school, and about 1.1 km away.
create function pg_temp.inside() returns jsonb language sql as $$
    select '{"latitude": 17.3851, "longitude": 78.4868, "accuracy_m": 8, "device_time": "2026-12-19T09:00:00+05:30", "device_info": "test"}'::jsonb;
$$;
create function pg_temp.outside() returns jsonb language sql as $$
    select '{"latitude": 17.395, "longitude": 78.4867, "accuracy_m": 8}'::jsonb;
$$;

set local role authenticated;

-- ---------------------------------------------------------------------------
-- Scout Master of Unit T One
-- ---------------------------------------------------------------------------

select pg_temp.act_as('15000000-0000-0000-0000-000000000001');

select extensions.is(
    public.attendance_context('55000000-0000-0000-0000-000000000001') ->> 'geofence_mode'
        || '|' || (public.attendance_context('55000000-0000-0000-0000-000000000001') ->> 'geofence_radius_m'),
    'warn|100',
    'the leader gets the unit''s geofence and the default policy'
);
select extensions.throws_ok(
    $$select public.submit_attendance('55000000-0000-0000-0000-000000000001', pg_temp.today() + 1,
        null, pg_temp.roll('present', 'present'), pg_temp.inside())$$,
    '22023', null, 'a future date is refused');
select extensions.throws_ok(
    $$select public.submit_attendance('55000000-0000-0000-0000-000000000001', pg_temp.today() - 3,
        null, pg_temp.roll('present', 'present'), pg_temp.inside())$$,
    '22023', null, 'a date older than the late-submission window is refused');
select extensions.throws_ok(
    $$select public.submit_attendance('55000000-0000-0000-0000-000000000001', pg_temp.today(), null,
        '[{"member_id":"65000000-0000-0000-0000-000000000001","status":"present"}]', pg_temp.inside())$$,
    '22023', null, 'a roll that leaves out an active member is refused');
select extensions.throws_ok(
    $$select public.submit_attendance('55000000-0000-0000-0000-000000000001', pg_temp.today(), null,
        pg_temp.roll('present', 'present') || '[{"member_id":"65000000-0000-0000-0000-000000000003","status":"present"}]',
        pg_temp.inside())$$,
    '22023', null, 'a roll that includes an inactive member is refused');
select extensions.throws_ok(
    $$select public.submit_attendance('55000000-0000-0000-0000-000000000001', pg_temp.today(), null,
        pg_temp.roll('present', 'present') || '[{"member_id":"65000000-0000-0000-0000-000000000001","status":"absent"}]',
        pg_temp.inside())$$,
    '22023', null, 'a member listed twice is refused');
select extensions.throws_ok(
    $$select public.submit_attendance('55000000-0000-0000-0000-000000000001', pg_temp.today(), null,
        pg_temp.roll('present', 'late'), pg_temp.inside())$$,
    '22023', null, 'an unknown status is refused');

select extensions.is(
    (select r ->> 'geofence_result' || '|' || (r ->> 'blocked') || '|' || (r ->> 'present') || '|' || (r ->> 'absent')
     from public.submit_attendance('55000000-0000-0000-0000-000000000001', pg_temp.today(), null,
          pg_temp.roll('present', 'absent'), pg_temp.inside()) as r),
    'inside|false|1|1',
    'a roll taken at the school is accepted and inside the geofence');
select extensions.ok(
    (select distance_m < 100 and submitted_by = '15000000-0000-0000-0000-000000000001'
            and title = 'Unit meeting' and device_time is not null
     from public.attendance_sessions where title = 'Unit meeting'),
    'the server stored the distance, submitter, default title and device time');
select extensions.throws_ok(
    $$select public.submit_attendance('55000000-0000-0000-0000-000000000001', pg_temp.today(), 'unit MEETING',
        pg_temp.roll('present', 'present'), pg_temp.inside())$$,
    '23505', null, 'a second roll for the same unit, date and session is refused');
select extensions.is(
    (select r ->> 'geofence_result' || '|' || (r ->> 'blocked')
     from public.submit_attendance('55000000-0000-0000-0000-000000000001', pg_temp.today(), 'Parade',
          pg_temp.roll('present', 'leave'), pg_temp.outside()) as r),
    'outside|false',
    'in warn mode a roll taken away from the school is accepted but flagged');
select extensions.is(
    (select reason || '|' || blocked::text || '|' || (distance_m > 1000)::text
     from public.attendance_exceptions where session_id is not null),
    'outside_geofence|false|true',
    'the out-of-geofence attempt is recorded as an exception');
select extensions.throws_ok(
    $$insert into public.attendance_records (session_id, member_id, status)
      select id, '65000000-0000-0000-0000-000000000001', 'present' from public.attendance_sessions limit 1$$,
    '42501', null, 'records cannot be written directly');
select extensions.is(
    (select count(*)::integer from public.attendance_sessions), 2,
    'the leader sees their unit''s sessions');
select extensions.throws_ok(
    $$select public.correct_attendance(
        (select id from public.attendance_records limit 1), 'present', 'Arrived late')$$,
    '42501', null, 'a Scout Master cannot correct submitted attendance');
select extensions.throws_ok(
    $$select public.update_attendance_settings('25000000-0000-0000-0000-000000000001', 'block', 100, 2)$$,
    '42501', null, 'a Scout Master cannot change the geofence policy');

-- ---------------------------------------------------------------------------
-- Other leaders and officials
-- ---------------------------------------------------------------------------

select pg_temp.act_as('15000000-0000-0000-0000-000000000002');
select extensions.throws_ok(
    $$select public.attendance_context('55000000-0000-0000-0000-000000000001')$$,
    '42501', null, 'a leader of another unit cannot take this unit''s roll');
select extensions.is(
    (select count(*)::integer from public.attendance_sessions), 0,
    'a leader of another unit sees none of these sessions');

select pg_temp.act_as('15000000-0000-0000-0000-000000000004');
select extensions.is(
    (select count(*)::integer from public.attendance_records), 4,
    'a State Official can read attendance');
select extensions.throws_ok(
    $$select public.submit_attendance('55000000-0000-0000-0000-000000000001', pg_temp.today(), 'Rally',
        pg_temp.roll('present', 'present'), pg_temp.inside())$$,
    '42501', null, 'a State Official cannot take a roll');

-- ---------------------------------------------------------------------------
-- Block mode
-- ---------------------------------------------------------------------------

select pg_temp.act_as('15000000-0000-0000-0000-000000000005');
select extensions.lives_ok(
    $$select public.update_attendance_settings('25000000-0000-0000-0000-000000000001', 'block', 100, 2)$$,
    'the Super Admin can switch the policy to block');

select pg_temp.act_as('15000000-0000-0000-0000-000000000001');
select extensions.is(
    (select (r ->> 'blocked') || '|' || (r ->> 'geofence_result')
     from public.submit_attendance('55000000-0000-0000-0000-000000000001', pg_temp.today() - 1, null,
          pg_temp.roll('present', 'present'), pg_temp.outside()) as r),
    'true|outside',
    'in block mode a roll taken away from the school is refused');
select extensions.is(
    (select (r ->> 'blocked') || '|' || (r ->> 'geofence_result')
     from public.submit_attendance('55000000-0000-0000-0000-000000000001', pg_temp.today() - 1, null,
          pg_temp.roll('present', 'present'), '{}'::jsonb) as r),
    'true|no_location',
    'in block mode a roll without location is refused');
select extensions.is(
    (select count(*)::integer from public.attendance_exceptions where blocked),
    2,
    'both blocked attempts are recorded');
select extensions.is(
    (select count(*)::integer from public.attendance_sessions where session_date = pg_temp.today() - 1),
    0,
    'no session was created by a blocked attempt');

-- ---------------------------------------------------------------------------
-- School Coordinator: takes a roll and corrects others' rolls
-- ---------------------------------------------------------------------------

select pg_temp.act_as('15000000-0000-0000-0000-000000000003');
select extensions.lives_ok(
    $$select public.submit_attendance('55000000-0000-0000-0000-000000000001', pg_temp.today() - 1, 'Coordinator roll',
        pg_temp.roll('absent', 'present'), pg_temp.inside())$$,
    'a School Coordinator can take a roll inside the geofence in block mode (a day late)');
select extensions.throws_ok(
    $$select public.correct_attendance(
        (select r.id from public.attendance_records r join public.attendance_sessions s on s.id = r.session_id
          where s.title = 'Unit meeting' and r.member_id = '65000000-0000-0000-0000-000000000002'),
        'present', 'ok')$$,
    '22023', null, 'a correction needs a reason of at least 5 characters');
select extensions.lives_ok(
    $$select public.correct_attendance(
        (select r.id from public.attendance_records r join public.attendance_sessions s on s.id = r.session_id
          where s.title = 'Unit meeting' and r.member_id = '65000000-0000-0000-0000-000000000002'),
        'present', 'Arrived after the roll was taken')$$,
    'a School Coordinator can correct a roll submitted by the Scout Master');
select extensions.is(
    (select r.status || '|' || (r.corrected_by = '15000000-0000-0000-0000-000000000003')::text
     from public.attendance_records r join public.attendance_sessions s on s.id = r.session_id
     where s.title = 'Unit meeting' and r.member_id = '65000000-0000-0000-0000-000000000002'),
    'present|true',
    'the correction is stored with who made it');
select extensions.throws_ok(
    $$select public.correct_attendance(
        (select r.id from public.attendance_records r join public.attendance_sessions s on s.id = r.session_id
          where s.title = 'Coordinator roll' and r.member_id = '65000000-0000-0000-0000-000000000001'),
        'present', 'Changing my own roll')$$,
    '42501', null, 'nobody can correct a roll they submitted themselves');

-- ---------------------------------------------------------------------------
-- Percentages and audit
-- ---------------------------------------------------------------------------

select pg_temp.act_as('15000000-0000-0000-0000-000000000005');
-- A: present, present, absent = 66.7 %. B: present (corrected), leave, present = 100 % (leave not counted).
select extensions.results_eq(
    $$select member_code, present, absent, on_leave, percentage
      from public.attendance_percentages(pg_temp.today() - 7, pg_temp.today()) order by member_code$$,
    $$values ('T-A'::text, 2, 1, 0, 66.7::numeric), ('T-B'::text, 2, 0, 1, 100.0::numeric)$$,
    'attendance percentages count present over present + absent');

select extensions.results_eq(
    $$select title, submitted_by_name, present, absent, on_leave, corrected
      from public.attendance_session_summaries(pg_temp.today() - 7, pg_temp.today()) order by title$$,
    $$values ('Coordinator roll'::text, 'Coordinator T'::text, 1, 1, 0, 0), ('Parade', 'Leader One', 1, 0, 1, 0),
             ('Unit meeting', 'Leader One', 2, 0, 0, 1)$$,
    'session summaries count each status and corrections, with the submitter name');
select extensions.is(
    (select count(*)::integer from public.attendance_exceptions where attempted_by_name = 'Leader One'),
    (select count(*)::integer from public.attendance_exceptions),
    'exceptions keep the name of who attempted the roll');

select pg_temp.act_as('15000000-0000-0000-0000-000000000002');
select extensions.is(
    (select count(*)::integer from public.attendance_percentages(pg_temp.today() - 7, pg_temp.today())),
    0,
    'percentages respect the caller''s scope');

reset role;
select extensions.results_eq(
    $$select action, count(*)::integer from public.audit_events
      where organisation_id = '25000000-0000-0000-0000-000000000001'
      group by action order by action collate "C"$$,
    $$values ('attendance.blocked'::text, 2), ('attendance.corrected', 1),
             ('attendance.submitted', 3), ('attendance_settings.updated', 1)$$,
    'submissions, blocks, corrections and policy changes are audited');
select extensions.is(
    (select details ->> 'reason' from public.audit_events where action = 'attendance.corrected'),
    'Arrived after the roll was taken',
    'the correction reason is in the audit trail');

select * from extensions.finish();
rollback;
