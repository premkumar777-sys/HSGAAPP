begin;

create extension if not exists pgtap with schema extensions;

select extensions.plan(50);

-- Synthetic fixtures only.
insert into auth.users (id, email, raw_app_meta_data, raw_user_meta_data) values
    ('1e200000-0000-0000-0000-000000000001', 'admin@events.test.invalid', '{}', '{}'),
    ('1e200000-0000-0000-0000-000000000002', 'state@events.test.invalid', '{}', '{}'),
    ('1e200000-0000-0000-0000-000000000003', 'district-one@events.test.invalid', '{}', '{}'),
    ('1e200000-0000-0000-0000-000000000004', 'district-two@events.test.invalid', '{}', '{}'),
    ('1e200000-0000-0000-0000-000000000005', 'coordinator@events.test.invalid', '{}', '{}'),
    ('1e200000-0000-0000-0000-000000000006', 'scouts-a@events.test.invalid', '{}', '{}'),
    ('1e200000-0000-0000-0000-000000000007', 'guides-b@events.test.invalid', '{}', '{}'),
    ('1e200000-0000-0000-0000-000000000008', 'scouts-c@events.test.invalid', '{}', '{}');

insert into public.organisations (id, name, code) values
    ('2e200000-0000-0000-0000-000000000001', 'Fictional Organisation Events', 'EVO');
insert into public.districts (id, organisation_id, name, code) values
    ('3e200000-0000-0000-0000-000000000001', '2e200000-0000-0000-0000-000000000001', 'Event District One', 'ED1'),
    ('3e200000-0000-0000-0000-000000000002', '2e200000-0000-0000-0000-000000000001', 'Event District Two', 'ED2');
insert into public.schools (id, organisation_id, district_id, name, code) values
    ('4e200000-0000-0000-0000-000000000001', '2e200000-0000-0000-0000-000000000001',
     '3e200000-0000-0000-0000-000000000001', 'Event School One', 'ES1'),
    ('4e200000-0000-0000-0000-000000000002', '2e200000-0000-0000-0000-000000000001',
     '3e200000-0000-0000-0000-000000000002', 'Event School Two', 'ES2');
insert into public.units (id, organisation_id, district_id, school_id, name, code, wing) values
    ('5e200000-0000-0000-0000-00000000000a', '2e200000-0000-0000-0000-000000000001', '3e200000-0000-0000-0000-000000000001',
     '4e200000-0000-0000-0000-000000000001', 'Scouts A', 'EA', 'scouts'),
    ('5e200000-0000-0000-0000-00000000000b', '2e200000-0000-0000-0000-000000000001', '3e200000-0000-0000-0000-000000000001',
     '4e200000-0000-0000-0000-000000000001', 'Guides B', 'EB', 'guides'),
    ('5e200000-0000-0000-0000-00000000000c', '2e200000-0000-0000-0000-000000000001', '3e200000-0000-0000-0000-000000000002',
     '4e200000-0000-0000-0000-000000000002', 'Scouts C', 'EC', 'scouts');

insert into public.members (id, organisation_id, district_id, school_id, unit_id, member_code,
                            full_name, gender, date_of_birth, consent_given_by, status)
select ('6e200000-0000-0000-0000-00000000000' || n)::uuid, '2e200000-0000-0000-0000-000000000001',
       d::uuid, s::uuid, u::uuid, 'EVO-' || n, 'Event Member ' || n, g, '2013-01-01', 'guardian', st
from (values
    ('1', '3e200000-0000-0000-0000-000000000001', '4e200000-0000-0000-0000-000000000001', '5e200000-0000-0000-0000-00000000000a', 'male', 'active'),
    ('2', '3e200000-0000-0000-0000-000000000001', '4e200000-0000-0000-0000-000000000001', '5e200000-0000-0000-0000-00000000000a', 'male', 'active'),
    ('3', '3e200000-0000-0000-0000-000000000001', '4e200000-0000-0000-0000-000000000001', '5e200000-0000-0000-0000-00000000000b', 'female', 'active'),
    ('4', '3e200000-0000-0000-0000-000000000002', '4e200000-0000-0000-0000-000000000002', '5e200000-0000-0000-0000-00000000000c', 'male', 'active'),
    ('5', '3e200000-0000-0000-0000-000000000001', '4e200000-0000-0000-0000-000000000001', '5e200000-0000-0000-0000-00000000000a', 'male', 'inactive'),
    ('6', '3e200000-0000-0000-0000-000000000001', '4e200000-0000-0000-0000-000000000001', '5e200000-0000-0000-0000-00000000000a', 'male', 'active')
) as v (n, d, s, u, g, st);

insert into public.user_assignments (user_id, role_id, organisation_id, district_id, school_id, unit_id)
select u.id, r.id, '2e200000-0000-0000-0000-000000000001', u.district, u.school, u.unit
from (values
    ('1e200000-0000-0000-0000-000000000001'::uuid, 'super_admin', null::uuid, null::uuid, null::uuid),
    ('1e200000-0000-0000-0000-000000000002'::uuid, 'state_official', null, null, null),
    ('1e200000-0000-0000-0000-000000000003'::uuid, 'district_official', '3e200000-0000-0000-0000-000000000001'::uuid, null, null),
    ('1e200000-0000-0000-0000-000000000004'::uuid, 'district_official', '3e200000-0000-0000-0000-000000000002'::uuid, null, null),
    ('1e200000-0000-0000-0000-000000000005'::uuid, 'school_coordinator', '3e200000-0000-0000-0000-000000000001'::uuid,
     '4e200000-0000-0000-0000-000000000001'::uuid, null),
    ('1e200000-0000-0000-0000-000000000006'::uuid, 'scout_master', '3e200000-0000-0000-0000-000000000001'::uuid,
     '4e200000-0000-0000-0000-000000000001'::uuid, '5e200000-0000-0000-0000-00000000000a'::uuid),
    ('1e200000-0000-0000-0000-000000000007'::uuid, 'guide_captain', '3e200000-0000-0000-0000-000000000001'::uuid,
     '4e200000-0000-0000-0000-000000000001'::uuid, '5e200000-0000-0000-0000-00000000000b'::uuid),
    ('1e200000-0000-0000-0000-000000000008'::uuid, 'scout_master', '3e200000-0000-0000-0000-000000000002'::uuid,
     '4e200000-0000-0000-0000-000000000002'::uuid, '5e200000-0000-0000-0000-00000000000c'::uuid)
) as u (id, role, district, school, unit)
join public.roles as r on r.code = u.role;

create function pg_temp.act_as(p_user uuid) returns void language sql as $$
    select set_config('request.jwt.claim.sub', p_user::text, true),
           set_config('request.jwt.claims', json_build_object('sub', p_user, 'role', 'authenticated')::text, true);
$$;

-- The district camp: scouts only, two places, today to the day after tomorrow.
create function pg_temp.camp_details() returns jsonb language sql as $$
    select jsonb_build_object(
        'organisation_id', '2e200000-0000-0000-0000-000000000001',
        'title', 'District One Scout Camp', 'kind', 'camp', 'level', 'district',
        'district_id', '3e200000-0000-0000-0000-000000000001', 'open_to', 'scouts',
        'venue', 'Fictional Campsite', 'latitude', 17.400000, 'longitude', 78.400000, 'radius_m', 300,
        'starts_on', (now() at time zone 'Asia/Kolkata')::date,
        'ends_on', (now() at time zone 'Asia/Kolkata')::date + 2,
        'capacity', 2, 'requirements', 'Uniform, water bottle');
$$;

create table pg_temp.ids (name text primary key, id uuid);
grant all on pg_temp.ids to authenticated;
grant execute on all functions in schema pg_temp to authenticated;

set local role authenticated;

-- Planning ------------------------------------------------------------------

select pg_temp.act_as('1e200000-0000-0000-0000-000000000006');
select extensions.throws_ok($$select public.save_event(null, pg_temp.camp_details())$$, '42501', null,
    'a scout master cannot plan events');

select pg_temp.act_as('1e200000-0000-0000-0000-000000000004');
select extensions.throws_ok($$select public.save_event(null, pg_temp.camp_details())$$, '42501', null,
    'a district official cannot plan in another district');

select pg_temp.act_as('1e200000-0000-0000-0000-000000000003');
insert into pg_temp.ids select 'camp', public.save_event(null, pg_temp.camp_details());
select extensions.ok((select id from pg_temp.ids where name = 'camp') is not null,
    'a district official plans a camp in their district');
select extensions.throws_ok(
    $$select public.save_event(null, pg_temp.camp_details() || '{"starts_on": "2020-01-01", "ends_on": "2020-01-02"}')$$,
    '22023', null, 'past dates are refused');
select extensions.throws_ok(
    $$select public.save_event(null, pg_temp.camp_details() || '{"title": " "}')$$, '22023', null,
    'a name is required');

reset role;
select extensions.matches((select event_code from public.events where id = (select id from pg_temp.ids where name = 'camp')),
    '^EVT-\d{4}-\d{4}$', 'events get a code like EVT-2026-0001');
set local role authenticated;

select pg_temp.act_as('1e200000-0000-0000-0000-000000000006');
select extensions.is((select count(*)::int from public.list_events('all') where id = (select id from pg_temp.ids where name = 'camp')),
    0, 'leaders do not see a draft');

-- Approval --------------------------------------------------------------------

select pg_temp.act_as('1e200000-0000-0000-0000-000000000003');
select public.submit_event((select id from pg_temp.ids where name = 'camp'));
select extensions.throws_ok($$select public.decide_event((select id from pg_temp.ids where name = 'camp'), true, null)$$,
    '42501', null, 'the planner cannot approve their own district camp');

select pg_temp.act_as('1e200000-0000-0000-0000-000000000002');
select extensions.ok((select needs_my_approval from public.list_events('all')
                      where id = (select id from pg_temp.ids where name = 'camp')),
    'a state official sees the camp waiting for approval');
select extensions.throws_ok($$select public.decide_event((select id from pg_temp.ids where name = 'camp'), false, ' ')$$,
    '22023', null, 'returning an event needs a note');
select extensions.lives_ok($$select public.decide_event((select id from pg_temp.ids where name = 'camp'), true, null)$$,
    'the state official approves it');

reset role;
select extensions.is(
    (select count(*)::int from public.notifications
     where kind = 'event' and entity_id = (select id from pg_temp.ids where name = 'camp')
       and user_id = '1e200000-0000-0000-0000-000000000002' and title like 'Event to approve:%'),
    1, 'approvers were told it was waiting');
select extensions.is(
    (select count(*)::int from public.notifications
     where kind = 'event' and entity_id = (select id from pg_temp.ids where name = 'camp')
       and user_id = '1e200000-0000-0000-0000-000000000003' and title like 'Event approved:%'),
    1, 'the planner was told it was approved');
set local role authenticated;

-- A state official cannot approve their own state event; another state-level approver can.
select pg_temp.act_as('1e200000-0000-0000-0000-000000000002');
insert into pg_temp.ids select 'state_event', public.save_event(null, pg_temp.camp_details() || jsonb_build_object(
    'title', 'State Rally', 'kind', 'rally', 'level', 'state', 'district_id', null, 'open_to', 'all'));
select public.submit_event((select id from pg_temp.ids where name = 'state_event'));
select extensions.throws_ok(
    $$select public.decide_event((select id from pg_temp.ids where name = 'state_event'), true, null)$$, '42501', null,
    'a state official cannot approve their own event');
select pg_temp.act_as('1e200000-0000-0000-0000-000000000001');
select extensions.lives_ok(
    $$select public.decide_event((select id from pg_temp.ids where name = 'state_event'), true, null)$$,
    'the Super Admin approves it');

-- A school event is approved by the district above it.
select pg_temp.act_as('1e200000-0000-0000-0000-000000000005');
insert into pg_temp.ids select 'school_event', public.save_event(null, pg_temp.camp_details() || jsonb_build_object(
    'title', 'School One Hike', 'kind', 'hike', 'level', 'school', 'school_id', '4e200000-0000-0000-0000-000000000001',
    'open_to', 'all', 'capacity', null));
select public.submit_event((select id from pg_temp.ids where name = 'school_event'));
select pg_temp.act_as('1e200000-0000-0000-0000-000000000004');
select extensions.throws_ok(
    $$select public.decide_event((select id from pg_temp.ids where name = 'school_event'), true, null)$$, '42501', null,
    'another district cannot approve it');
select pg_temp.act_as('1e200000-0000-0000-0000-000000000003');
select extensions.lives_ok(
    $$select public.decide_event((select id from pg_temp.ids where name = 'school_event'), true, null)$$,
    'its own district approves it');
select extensions.throws_ok(
    $$select public.save_event((select id from pg_temp.ids where name = 'school_event'), pg_temp.camp_details())$$,
    '22023', null, 'an approved event can no longer be edited');

-- Who sees it --------------------------------------------------------------------

select pg_temp.act_as('1e200000-0000-0000-0000-000000000006');
select extensions.ok((select registration_open from public.list_events('upcoming')
                      where id = (select id from pg_temp.ids where name = 'camp')),
    'a scout master in the district sees the approved camp, open for registration');
select pg_temp.act_as('1e200000-0000-0000-0000-000000000008');
select extensions.is((select count(*)::int from public.list_events('all') where id = (select id from pg_temp.ids where name = 'camp')),
    0, 'a scout master in another district does not');
select extensions.throws_ok($$select public.event_detail((select id from pg_temp.ids where name = 'camp'))$$,
    '42501', null, 'nor can they open it');

-- Registration ----------------------------------------------------------------------

select pg_temp.act_as('1e200000-0000-0000-0000-000000000006');
select extensions.is(
    (select array_agg(member_code order by member_code) from public.event_registration_candidates(
        (select id from pg_temp.ids where name = 'camp'))),
    array['EVO-1', 'EVO-2', 'EVO-6'], 'candidates: the leader''s active members');
select extensions.is(
    public.register_event_members((select id from pg_temp.ids where name = 'camp'),
        array['6e200000-0000-0000-0000-000000000001', '6e200000-0000-0000-0000-000000000002']::uuid[]),
    2, 'the scout master registers two members');
select extensions.throws_ok(
    $$select public.register_event_members((select id from pg_temp.ids where name = 'camp'),
        array['6e200000-0000-0000-0000-000000000006']::uuid[])$$, '22023', null, 'the camp is full');
select extensions.throws_ok(
    $$select public.register_event_members((select id from pg_temp.ids where name = 'camp'),
        array['6e200000-0000-0000-0000-000000000005']::uuid[])$$, '42501', null, 'inactive members cannot be registered');
select extensions.throws_ok(
    $$select public.register_event_members((select id from pg_temp.ids where name = 'camp'),
        array['6e200000-0000-0000-0000-000000000004']::uuid[])$$, '42501', null, 'nor members of other units');
select pg_temp.act_as('1e200000-0000-0000-0000-000000000007');
select extensions.throws_ok(
    $$select public.register_event_members((select id from pg_temp.ids where name = 'camp'),
        array['6e200000-0000-0000-0000-000000000003']::uuid[])$$, '42501', null, 'guides cannot join a scouts-only camp');
select extensions.is((select count(*)::int from public.event_participants((select id from pg_temp.ids where name = 'camp'))),
    0, 'the guide captain sees no participants from other units');

select pg_temp.act_as('1e200000-0000-0000-0000-000000000006');
select extensions.lives_ok(
    $$select public.withdraw_event_member((select id from pg_temp.ids where name = 'camp'), '6e200000-0000-0000-0000-000000000002')$$,
    'a member can be withdrawn');
select extensions.is(
    public.register_event_members((select id from pg_temp.ids where name = 'camp'),
        array['6e200000-0000-0000-0000-000000000002']::uuid[]),
    1, 'and registered again');

-- Camp roll -------------------------------------------------------------------------

select extensions.throws_ok(
    $$select public.submit_event_attendance((select id from pg_temp.ids where name = 'camp'),
        (now() at time zone 'Asia/Kolkata')::date,
        '[{"member_id": "6e200000-0000-0000-0000-000000000001", "status": "present"}]', '{}')$$,
    '42501', null, 'a leader who is not on the staff cannot take the camp roll');

select pg_temp.act_as('1e200000-0000-0000-0000-000000000003');
select extensions.throws_ok(
    $$select public.set_event_staff((select id from pg_temp.ids where name = 'camp'),
        '1e200000-0000-0000-0000-000000000008', 'Quartermaster')$$, '22023', null,
    'staff must come from the event''s area');
select public.set_event_staff((select id from pg_temp.ids where name = 'camp'), '1e200000-0000-0000-0000-000000000006',
                              'Roll caller');

select pg_temp.act_as('1e200000-0000-0000-0000-000000000006');
select extensions.is(
    public.submit_event_attendance((select id from pg_temp.ids where name = 'camp'),
        (now() at time zone 'Asia/Kolkata')::date,
        '[{"member_id": "6e200000-0000-0000-0000-000000000001", "status": "present"},
          {"member_id": "6e200000-0000-0000-0000-000000000002", "status": "absent"}]',
        '{"latitude": 17.4005, "longitude": 78.4005, "accuracy_m": 12}') - 'distance_m',
    '{"blocked": false, "geofence_result": "inside", "radius_m": 300, "present": 1, "absent": 1}'::jsonb,
    'staff take the camp roll at the site');
select extensions.throws_ok(
    $$select public.submit_event_attendance((select id from pg_temp.ids where name = 'camp'),
        (now() at time zone 'Asia/Kolkata')::date,
        '[{"member_id": "6e200000-0000-0000-0000-000000000001", "status": "absent"}]', '{}')$$,
    '22023', null, 'a member cannot be marked twice on one day');
select extensions.throws_ok(
    $$select public.submit_event_attendance((select id from pg_temp.ids where name = 'camp'),
        (now() at time zone 'Asia/Kolkata')::date + 1,
        '[{"member_id": "6e200000-0000-0000-0000-000000000001", "status": "present"}]', '{}')$$,
    '22023', null, 'future days cannot be marked');
select extensions.throws_ok(
    $$select public.submit_event_attendance((select id from pg_temp.ids where name = 'camp'),
        (now() at time zone 'Asia/Kolkata')::date,
        '[{"member_id": "6e200000-0000-0000-0000-000000000006", "status": "present"}]', '{}')$$,
    '22023', null, 'only registered members can be marked');
select extensions.throws_ok(
    $$select public.correct_event_attendance(
        (select record_id from public.event_attendance_sheet((select id from pg_temp.ids where name = 'camp'),
            (now() at time zone 'Asia/Kolkata')::date) where member_code = 'EVO-2'), 'present', '')$$,
    '22023', null, 'a correction needs a reason');
select extensions.lives_ok(
    $$select public.correct_event_attendance(
        (select record_id from public.event_attendance_sheet((select id from pg_temp.ids where name = 'camp'),
            (now() at time zone 'Asia/Kolkata')::date) where member_code = 'EVO-2'), 'present', 'Arrived late')$$,
    'with a reason it is corrected');
select extensions.is(
    (select days_present from public.event_participants((select id from pg_temp.ids where name = 'camp'))
     where member_code = 'EVO-2'), 1, 'participants show days present');

-- A roll far from the site is flagged.
reset role;
insert into public.event_registrations (event_id, member_id, unit_id)
values ((select id from pg_temp.ids where name = 'camp'), '6e200000-0000-0000-0000-000000000006',
        '5e200000-0000-0000-0000-00000000000a');
set local role authenticated;
select extensions.is(
    public.submit_event_attendance((select id from pg_temp.ids where name = 'camp'),
        (now() at time zone 'Asia/Kolkata')::date,
        '[{"member_id": "6e200000-0000-0000-0000-000000000006", "status": "present"}]',
        '{"latitude": 17.5, "longitude": 78.5}') ->> 'geofence_result',
    'outside', 'a roll away from the site is recorded as outside');
select extensions.is(
    ((public.event_detail((select id from pg_temp.ids where name = 'camp')) -> 'days' -> 0) ->> 'flagged')::int,
    1, 'and counted as flagged for the day');

-- Report ---------------------------------------------------------------------------------

select extensions.throws_ok(
    $$select public.submit_event_report((select id from pg_temp.ids where name = 'camp'), 'Too short')$$,
    '22023', null, 'the report needs some substance');
select extensions.lives_ok(
    $$select public.submit_event_report((select id from pg_temp.ids where name = 'camp'),
        'Three days of pioneering, first aid and a campfire. Everyone returned safely.')$$,
    'staff submit the final report');
reset role;
select extensions.is((select status from public.events where id = (select id from pg_temp.ids where name = 'camp')),
    'completed', 'the event is completed');
set local role authenticated;

-- Reminders and cancellation -------------------------------------------------------------

reset role;
update public.events set starts_on = (now() at time zone 'Asia/Kolkata')::date + 2,
                         ends_on = (now() at time zone 'Asia/Kolkata')::date + 2
where id = (select id from pg_temp.ids where name = 'school_event');
insert into public.event_registrations (event_id, member_id, unit_id)
values ((select id from pg_temp.ids where name = 'school_event'), '6e200000-0000-0000-0000-000000000003',
        '5e200000-0000-0000-0000-00000000000b');
select extensions.ok(private.send_event_reminders() >= 1, 'events two days away send reminders');
select extensions.is(
    (select count(*)::int from public.notifications
     where entity_id = (select id from pg_temp.ids where name = 'school_event')
       and user_id = '1e200000-0000-0000-0000-000000000007' and title like 'Coming up:%'),
    1, 'the leader of a registered unit is reminded');
select extensions.is(private.send_event_reminders(), 0, 'each event is reminded once');
set local role authenticated;

select pg_temp.act_as('1e200000-0000-0000-0000-000000000005');
select extensions.throws_ok(
    $$select public.cancel_event((select id from pg_temp.ids where name = 'school_event'), '')$$, '22023', null,
    'cancelling needs a reason');
select extensions.lives_ok(
    $$select public.cancel_event((select id from pg_temp.ids where name = 'school_event'), 'Heavy rain forecast')$$,
    'the planner cancels it');

reset role;
set local role anon;
select extensions.throws_ok($$select * from public.list_events('all')$$, '42501', null, 'not open to anon');

reset role;
select * from extensions.finish();
rollback;
