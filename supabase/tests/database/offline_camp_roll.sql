begin;

create extension if not exists pgtap with schema extensions;

select extensions.plan(27);

-- Synthetic fixtures only.
insert into auth.users (id, email, raw_app_meta_data, raw_user_meta_data) values
    ('1d000000-0000-0000-0000-000000000001', 'district@offroll.test.invalid', '{}', '{}'),
    ('1d000000-0000-0000-0000-000000000002', 'head@offroll.test.invalid', '{}', '{}'),
    ('1d000000-0000-0000-0000-000000000003', 'staff@offroll.test.invalid', '{}', '{}'),
    ('1d000000-0000-0000-0000-000000000004', 'outsider@offroll.test.invalid', '{}', '{}');

insert into public.organisations (id, name, code) values
    ('2d000000-0000-0000-0000-000000000001', 'Fictional Organisation Offline Roll', 'OFR');
insert into public.districts (id, organisation_id, name, code) values
    ('3d000000-0000-0000-0000-000000000001', '2d000000-0000-0000-0000-000000000001', 'District OffRoll', 'OR1');
insert into public.schools (id, organisation_id, district_id, name, code) values
    ('4d000000-0000-0000-0000-000000000001', '2d000000-0000-0000-0000-000000000001',
     '3d000000-0000-0000-0000-000000000001', 'School OffRoll', 'OS1');
insert into public.units (id, organisation_id, district_id, school_id, name, code, wing) values
    ('5d000000-0000-0000-0000-000000000001', '2d000000-0000-0000-0000-000000000001', '3d000000-0000-0000-0000-000000000001',
     '4d000000-0000-0000-0000-000000000001', 'Unit OffRoll One', 'OU1', 'scouts'),
    ('5d000000-0000-0000-0000-000000000002', '2d000000-0000-0000-0000-000000000001', '3d000000-0000-0000-0000-000000000001',
     '4d000000-0000-0000-0000-000000000001', 'Unit OffRoll Two', 'OU2', 'scouts');
insert into public.members (id, organisation_id, district_id, school_id, unit_id, member_code,
                            full_name, gender, date_of_birth, consent_given_by, status)
select ('6d000000-0000-0000-0000-00000000000' || n)::uuid, '2d000000-0000-0000-0000-000000000001',
       '3d000000-0000-0000-0000-000000000001', '4d000000-0000-0000-0000-000000000001',
       '5d000000-0000-0000-0000-000000000001', 'OFR-M' || n, 'Member OffRoll ' || n,
       'male', '2013-01-01', 'guardian', 'active'
from generate_series(1, 4) as n;

insert into public.user_assignments (user_id, role_id, organisation_id, district_id, school_id, unit_id)
select u.id, r.id, '2d000000-0000-0000-0000-000000000001', '3d000000-0000-0000-0000-000000000001', u.school, u.unit
from (values
    ('1d000000-0000-0000-0000-000000000001'::uuid, 'district_official', null::uuid, null::uuid),
    ('1d000000-0000-0000-0000-000000000002'::uuid, 'scout_master', '4d000000-0000-0000-0000-000000000001'::uuid,
     '5d000000-0000-0000-0000-000000000001'::uuid),
    ('1d000000-0000-0000-0000-000000000003'::uuid, 'scout_master', '4d000000-0000-0000-0000-000000000001'::uuid,
     '5d000000-0000-0000-0000-000000000002'::uuid),
    ('1d000000-0000-0000-0000-000000000004'::uuid, 'scout_master', '4d000000-0000-0000-0000-000000000001'::uuid,
     '5d000000-0000-0000-0000-000000000002'::uuid)
) as u (id, role, school, unit)
join public.roles as r on r.code = u.role;

-- An approved camp (day before yesterday to tomorrow) headed by user 2, with
-- user 3 on its staff and a site 300 m across; and a cancelled one.
insert into public.events (id, organisation_id, event_code, title, kind, level, district_id, status, venue,
                           starts_on, ends_on, head_user_id, created_by, latitude, longitude, radius_m) values
    ('7d000000-0000-0000-0000-000000000001', '2d000000-0000-0000-0000-000000000001', 'EVT-OFR-0001',
     'Fictional Forest Camp', 'camp', 'district', '3d000000-0000-0000-0000-000000000001', 'approved',
     'Fictional Forest', private.today_ist() - 2, private.today_ist() + 1,
     '1d000000-0000-0000-0000-000000000002', '1d000000-0000-0000-0000-000000000001', 17.4, 78.4, 300),
    ('7d000000-0000-0000-0000-000000000002', '2d000000-0000-0000-0000-000000000001', 'EVT-OFR-0002',
     'Fictional Cancelled Camp', 'camp', 'district', '3d000000-0000-0000-0000-000000000001', 'cancelled',
     'Fictional Field', private.today_ist() - 1, private.today_ist(),
     '1d000000-0000-0000-0000-000000000002', '1d000000-0000-0000-0000-000000000001', 17.4, 78.4, 300);
insert into public.event_staff (event_id, user_id, duty) values
    ('7d000000-0000-0000-0000-000000000001', '1d000000-0000-0000-0000-000000000003', 'First aid');
insert into public.event_registrations (event_id, member_id, unit_id)
select '7d000000-0000-0000-0000-000000000001', ('6d000000-0000-0000-0000-00000000000' || n)::uuid,
       '5d000000-0000-0000-0000-000000000001'
from generate_series(1, 4) as n;

create function pg_temp.act_as(p_user uuid) returns void language sql as $$
    select set_config('request.jwt.claim.sub', p_user::text, true),
           set_config('request.jwt.claims', json_build_object('sub', p_user, 'role', 'authenticated')::text, true);
$$;
-- A day of the camp, counted from today in India.
create function pg_temp.day(p_offset integer) returns date language sql as $$
    select (now() at time zone 'Asia/Kolkata')::date + p_offset;
$$;
-- The phone's roll ids.
create function pg_temp.roll(p_name text) returns uuid language sql as $$
    select case p_name
        when 'A' then 'ad000000-0000-0000-0000-00000000000a'
        when 'B' then 'ad000000-0000-0000-0000-00000000000b'
        when 'C' then 'ad000000-0000-0000-0000-00000000000c'
        when 'D' then 'ad000000-0000-0000-0000-00000000000d'
    end::uuid;
$$;

-- Sent, and sent again -------------------------------------------------------------

set local role authenticated;
select pg_temp.act_as('1d000000-0000-0000-0000-000000000002');

select extensions.is(
    public.sync_event_roll(pg_temp.roll('A'), '7d000000-0000-0000-0000-000000000001', pg_temp.day(0),
        '[{"member_id": "6d000000-0000-0000-0000-000000000001", "status": "present"},
          {"member_id": "6d000000-0000-0000-0000-000000000002", "status": "absent"}]',
        '{"latitude": 17.4005, "longitude": 78.4005, "accuracy_m": 12}', now()) - 'distance_m',
    '{"blocked": false, "geofence_result": "inside", "radius_m": 300, "present": 1, "absent": 1,
      "skipped": [], "repeated": false}'::jsonb,
    'the camp head sends a roll taken on the phone');

select extensions.is(
    public.sync_event_roll(pg_temp.roll('A'), '7d000000-0000-0000-0000-000000000001', pg_temp.day(0),
        '[{"member_id": "6d000000-0000-0000-0000-000000000001", "status": "present"},
          {"member_id": "6d000000-0000-0000-0000-000000000002", "status": "absent"}]',
        '{"latitude": 17.4005, "longitude": 78.4005, "accuracy_m": 12}', now()) - 'distance_m',
    '{"blocked": false, "geofence_result": "inside", "radius_m": 300, "present": 1, "absent": 1,
      "skipped": [], "repeated": true}'::jsonb,
    'sending the same roll again gives the first answer');

reset role;
select extensions.is(
    (select count(*)::integer from public.event_roll_calls where client_id = pg_temp.roll('A')),
    1, 'and it is saved once');
select extensions.is(
    (select count(*)::integer from public.event_attendance
     where event_id = '7d000000-0000-0000-0000-000000000001' and attendance_date = pg_temp.day(0)),
    2, 'with one mark per member');
select extensions.is(
    (select count(*)::integer from public.audit_events
     where action = 'event.roll_submitted' and details ->> 'client_id' = pg_temp.roll('A')::text),
    1, 'and audited once, with the phone''s roll id');
set local role authenticated;

select extensions.throws_ok(
    $$select public.sync_event_roll(pg_temp.roll('A'), '7d000000-0000-0000-0000-000000000001', pg_temp.day(-1),
        '[{"member_id": "6d000000-0000-0000-0000-000000000001", "status": "present"}]', '{}', now())$$,
    '22023', 'This roll was already sent with different details.',
    'a roll id cannot be reused for another day');

-- Two phones mark the same member ------------------------------------------------

select pg_temp.act_as('1d000000-0000-0000-0000-000000000003');

select extensions.is(
    public.sync_event_roll(pg_temp.roll('B'), '7d000000-0000-0000-0000-000000000001', pg_temp.day(0),
        '[{"member_id": "6d000000-0000-0000-0000-000000000001", "status": "absent"},
          {"member_id": "6d000000-0000-0000-0000-000000000003", "status": "present"}]',
        '{"latitude": 17.4005, "longitude": 78.4005}', now()) -> 'skipped',
    '[{"member_id": "6d000000-0000-0000-0000-000000000001", "reason": "already_marked",
       "saved_status": "present"}]'::jsonb,
    'a member already marked that day is skipped and reported with the saved mark');

reset role;
select extensions.is(
    (select array_agg(status order by member_id) from public.event_attendance
     where event_id = '7d000000-0000-0000-0000-000000000001' and attendance_date = pg_temp.day(0)),
    array['present', 'absent', 'present'], 'the first roll to arrive wins; the new member is saved');
set local role authenticated;

select extensions.throws_ok(
    $$select public.sync_event_roll(pg_temp.roll('A'), '7d000000-0000-0000-0000-000000000001', pg_temp.day(0),
        '[{"member_id": "6d000000-0000-0000-0000-000000000001", "status": "present"}]', '{}', now())$$,
    '22023', 'This roll was already sent with different details.',
    'another user cannot replay someone else''s roll id');

-- A member withdrawn while the phone was offline, sent hours later -------------------

reset role;
update public.event_registrations set status = 'withdrawn', withdrawn_at = now()
where event_id = '7d000000-0000-0000-0000-000000000001' and member_id = '6d000000-0000-0000-0000-000000000004';
set local role authenticated;

select extensions.is(
    public.sync_event_roll(pg_temp.roll('C'), '7d000000-0000-0000-0000-000000000001', pg_temp.day(-1),
        '[{"member_id": "6d000000-0000-0000-0000-000000000004", "status": "present"},
          {"member_id": "6d000000-0000-0000-0000-000000000003", "status": "absent"}]',
        '{"latitude": 17.4005, "longitude": 78.4005}', now() - interval '3 hours')
        - 'distance_m' - 'geofence_result' - 'radius_m',
    '{"blocked": false, "present": 0, "absent": 1, "repeated": false,
      "skipped": [{"member_id": "6d000000-0000-0000-0000-000000000004", "reason": "not_registered",
                   "saved_status": null}]}'::jsonb,
    'a member no longer registered is skipped and reported');

select extensions.is(
    (select (d ->> 'sent_later')::integer
     from jsonb_array_elements(public.event_detail('7d000000-0000-0000-0000-000000000001') -> 'days') as d
     where d ->> 'date' = pg_temp.day(-1)::text),
    1, 'event_detail counts the roll sent hours after it was taken');
select extensions.is(
    (select (d ->> 'sent_later')::integer
     from jsonb_array_elements(public.event_detail('7d000000-0000-0000-0000-000000000001') -> 'days') as d
     where d ->> 'date' = pg_temp.day(0)::text),
    0, 'rolls sent straight away are not counted as sent later');

reset role;
select extensions.ok(
    (select taken_at < submitted_at - interval '2 hours' from public.event_roll_calls
     where client_id = pg_temp.roll('C')),
    'the time the roll was taken is kept');
set local role authenticated;

-- The same rules as a roll sent straight away ----------------------------------------

select extensions.throws_ok(
    $$select public.sync_event_roll(gen_random_uuid(), '7d000000-0000-0000-0000-000000000001', pg_temp.day(1),
        '[{"member_id": "6d000000-0000-0000-0000-000000000001", "status": "present"}]', '{}', now())$$,
    '22023', 'Choose a day of the event, up to today.',
    'a roll for a day still to come is refused');

select extensions.throws_ok(
    $$select public.sync_event_roll(null, '7d000000-0000-0000-0000-000000000001', pg_temp.day(0),
        '[{"member_id": "6d000000-0000-0000-0000-000000000001", "status": "present"}]', '{}', now())$$,
    '22023', 'This roll has no id. Update the app and take it again.',
    'a roll without the phone''s id is refused');

select extensions.throws_ok(
    $$select public.sync_event_roll(gen_random_uuid(), '7d000000-0000-0000-0000-000000000001', pg_temp.day(0),
        '[]', '{}', now())$$,
    '22023', 'Mark at least one member',
    'an empty roll is refused');

select pg_temp.act_as('1d000000-0000-0000-0000-000000000004');
select extensions.throws_ok(
    $$select public.sync_event_roll(gen_random_uuid(), '7d000000-0000-0000-0000-000000000001', pg_temp.day(0),
        '[{"member_id": "6d000000-0000-0000-0000-000000000001", "status": "present"}]', '{}', now())$$,
    '42501', 'Only the camp head, staff or organisers take the camp roll',
    'a leader who does not run the camp cannot send its roll');

select pg_temp.act_as('1d000000-0000-0000-0000-000000000002');
select extensions.throws_ok(
    $$select public.sync_event_roll(gen_random_uuid(), '7d000000-0000-0000-0000-000000000002', pg_temp.day(0),
        '[{"member_id": "6d000000-0000-0000-0000-000000000001", "status": "present"}]', '{}', now())$$,
    '22023', 'The camp roll opens once the event is approved.',
    'a roll for a camp cancelled while the phone was offline is refused');

-- The HSGA rule that refuses a roll away from the site ----------------------------------

reset role;
insert into public.attendance_settings (organisation_id, geofence_mode)
values ('2d000000-0000-0000-0000-000000000001', 'block');
set local role authenticated;

select extensions.is(
    (select array[r ->> 'blocked', r ->> 'geofence_result', r ->> 'present', (r -> 'skipped')::text, r ->> 'repeated']
     from public.sync_event_roll(pg_temp.roll('D'), '7d000000-0000-0000-0000-000000000001', pg_temp.day(-2),
        '[{"member_id": "6d000000-0000-0000-0000-000000000001", "status": "present"}]',
        '{"latitude": 17.5, "longitude": 78.5}', now() - interval '2 days') as r),
    array['true', 'outside', '0', '[]', 'false'],
    'a roll taken away from the site is refused when HSGA blocks it');
select extensions.is(
    (select array[r ->> 'blocked', r ->> 'repeated']
     from public.sync_event_roll(pg_temp.roll('D'), '7d000000-0000-0000-0000-000000000001', pg_temp.day(-2),
        '[{"member_id": "6d000000-0000-0000-0000-000000000001", "status": "present"}]',
        '{"latitude": 17.5, "longitude": 78.5}', now() - interval '2 days') as r),
    array['true', 'true'], 'sent again, it is still refused, from the first answer');

reset role;
select extensions.is(
    (select count(*)::integer from public.event_attendance
     where event_id = '7d000000-0000-0000-0000-000000000001' and attendance_date = pg_temp.day(-2)),
    0, 'a refused roll saves no marks');
select extensions.is(
    (select count(*)::integer from public.audit_events
     where action = 'event.roll_blocked' and details ->> 'client_id' = pg_temp.roll('D')::text),
    1, 'and is audited once');
set local role authenticated;

-- The web and older apps: unchanged ----------------------------------------------------

select extensions.throws_ok(
    $$select public.submit_event_attendance('7d000000-0000-0000-0000-000000000001', pg_temp.day(0),
        '[{"member_id": "6d000000-0000-0000-0000-000000000001", "status": "present"}]',
        '{"latitude": 17.4005, "longitude": 78.4005}')$$,
    '22023', 'Some of these members are already marked for this day. Use a correction instead.',
    'submit_event_attendance still refuses a member already marked');
select extensions.is(
    public.submit_event_attendance('7d000000-0000-0000-0000-000000000001', pg_temp.day(-2),
        '[{"member_id": "6d000000-0000-0000-0000-000000000002", "status": "present"}]',
        '{"latitude": 17.4005, "longitude": 78.4005}') - 'distance_m',
    '{"blocked": false, "geofence_result": "inside", "radius_m": 300, "present": 1, "absent": 0}'::jsonb,
    'and answers as before');

-- Who may call what ---------------------------------------------------------------------

reset role;
select extensions.ok(
    not has_function_privilege('anon', 'public.sync_event_roll(uuid, uuid, date, jsonb, jsonb, timestamptz)',
                               'execute'),
    'signed-out visitors cannot send a roll');
select extensions.ok(
    not has_function_privilege('authenticated', 'private.take_event_roll(uuid, date, jsonb, jsonb, uuid, timestamptz)',
                               'execute'),
    'the shared roll function is not callable directly');
select extensions.ok(
    not has_function_privilege('authenticated', 'private.event_roll_result(public.event_roll_calls, jsonb)',
                               'execute'),
    'nor is the answer builder');

select * from extensions.finish();
rollback;
