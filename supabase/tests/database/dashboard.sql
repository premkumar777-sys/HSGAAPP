begin;

create extension if not exists pgtap with schema extensions;

select extensions.plan(22);

-- Synthetic fixtures only. Dates are relative to today in India.
insert into auth.users (id, email, raw_app_meta_data, raw_user_meta_data) values
    ('1f000000-0000-0000-0000-000000000001', 'district-one@dash.test.invalid', '{}', '{}'),
    ('1f000000-0000-0000-0000-000000000002', 'leader-a@dash.test.invalid', '{}', '{}'),
    ('1f000000-0000-0000-0000-000000000003', 'district-two@dash.test.invalid', '{}', '{}'),
    ('1f000000-0000-0000-0000-000000000004', 'secretary@dash.test.invalid', '{}', '{}'),
    ('1f000000-0000-0000-0000-000000000005', 'leader-b@dash.test.invalid', '{}', '{}'),
    ('1f000000-0000-0000-0000-000000000006', 'leader-d@dash.test.invalid', '{}', '{}');

insert into public.organisations (id, name, code) values
    ('2f000000-0000-0000-0000-000000000001', 'Fictional Organisation Dash', 'DSH');
insert into public.districts (id, organisation_id, name, code) values
    ('3f000000-0000-0000-0000-000000000001', '2f000000-0000-0000-0000-000000000001', 'District Dash One', 'DH1'),
    ('3f000000-0000-0000-0000-000000000002', '2f000000-0000-0000-0000-000000000001', 'District Dash Two', 'DH2');
insert into public.schools (id, organisation_id, district_id, name, code) values
    ('4f000000-0000-0000-0000-000000000001', '2f000000-0000-0000-0000-000000000001',
     '3f000000-0000-0000-0000-000000000001', 'School Dash One', 'SH1'),
    ('4f000000-0000-0000-0000-000000000002', '2f000000-0000-0000-0000-000000000001',
     '3f000000-0000-0000-0000-000000000002', 'School Dash Two', 'SH2');
insert into public.units (id, organisation_id, district_id, school_id, name, code, wing) values
    -- A: scouts, B: guides (same school), C: another district, D: no members
    ('5f000000-0000-0000-0000-00000000000a', '2f000000-0000-0000-0000-000000000001', '3f000000-0000-0000-0000-000000000001',
     '4f000000-0000-0000-0000-000000000001', 'Unit A', 'UA', 'scouts'),
    ('5f000000-0000-0000-0000-00000000000b', '2f000000-0000-0000-0000-000000000001', '3f000000-0000-0000-0000-000000000001',
     '4f000000-0000-0000-0000-000000000001', 'Unit B', 'UB', 'guides'),
    ('5f000000-0000-0000-0000-00000000000c', '2f000000-0000-0000-0000-000000000001', '3f000000-0000-0000-0000-000000000002',
     '4f000000-0000-0000-0000-000000000002', 'Unit C', 'UC', 'scouts'),
    ('5f000000-0000-0000-0000-00000000000d', '2f000000-0000-0000-0000-000000000001', '3f000000-0000-0000-0000-000000000001',
     '4f000000-0000-0000-0000-000000000001', 'Unit D', 'UD', 'scouts');

insert into public.members (id, organisation_id, district_id, school_id, unit_id, member_code,
                            full_name, gender, date_of_birth, consent_given_by, status)
select ('6f000000-0000-0000-0000-00000000000' || n)::uuid, '2f000000-0000-0000-0000-000000000001',
       d::uuid, s::uuid, u::uuid, 'DSH-' || n, 'Dash Member ' || n, 'male', '2013-01-01', 'guardian', st
from (values
    ('1', '3f000000-0000-0000-0000-000000000001', '4f000000-0000-0000-0000-000000000001', '5f000000-0000-0000-0000-00000000000a', 'active'),
    ('2', '3f000000-0000-0000-0000-000000000001', '4f000000-0000-0000-0000-000000000001', '5f000000-0000-0000-0000-00000000000a', 'active'),
    ('3', '3f000000-0000-0000-0000-000000000001', '4f000000-0000-0000-0000-000000000001', '5f000000-0000-0000-0000-00000000000a', 'active'),
    ('4', '3f000000-0000-0000-0000-000000000001', '4f000000-0000-0000-0000-000000000001', '5f000000-0000-0000-0000-00000000000a', 'inactive'),
    ('5', '3f000000-0000-0000-0000-000000000001', '4f000000-0000-0000-0000-000000000001', '5f000000-0000-0000-0000-00000000000b', 'active'),
    ('6', '3f000000-0000-0000-0000-000000000002', '4f000000-0000-0000-0000-000000000002', '5f000000-0000-0000-0000-00000000000c', 'active')
) as v (n, d, s, u, st);

insert into public.user_assignments (user_id, role_id, organisation_id, district_id, school_id, unit_id)
select u.id, r.id, '2f000000-0000-0000-0000-000000000001', u.district, u.school, u.unit
from (values
    ('1f000000-0000-0000-0000-000000000001'::uuid, 'district_official', '3f000000-0000-0000-0000-000000000001'::uuid, null::uuid, null::uuid),
    ('1f000000-0000-0000-0000-000000000002'::uuid, 'scout_master', '3f000000-0000-0000-0000-000000000001'::uuid,
     '4f000000-0000-0000-0000-000000000001'::uuid, '5f000000-0000-0000-0000-00000000000a'::uuid),
    ('1f000000-0000-0000-0000-000000000003'::uuid, 'district_official', '3f000000-0000-0000-0000-000000000002'::uuid, null, null),
    ('1f000000-0000-0000-0000-000000000004'::uuid, 'secretary', null, null, null),
    ('1f000000-0000-0000-0000-000000000005'::uuid, 'guide_captain', '3f000000-0000-0000-0000-000000000001'::uuid,
     '4f000000-0000-0000-0000-000000000001'::uuid, '5f000000-0000-0000-0000-00000000000b'::uuid),
    ('1f000000-0000-0000-0000-000000000006'::uuid, 'scout_master', '3f000000-0000-0000-0000-000000000001'::uuid,
     '4f000000-0000-0000-0000-000000000001'::uuid, '5f000000-0000-0000-0000-00000000000d'::uuid)
) as u (id, role, district, school, unit)
join public.roles as r on r.code = u.role;

-- Leader A checked in from outside, then at the school, today. Leader D only
-- from outside. Leader B's last check-in was 10 days ago.
insert into public.leader_check_ins (organisation_id, district_id, school_id, user_id, user_name, unit_names,
                                     check_in_date, geofence_radius_m, geofence_result, blocked)
select '2f000000-0000-0000-0000-000000000001', '3f000000-0000-0000-0000-000000000001', '4f000000-0000-0000-0000-000000000001',
       v.id::uuid, 'Leader', 'Unit', (now() at time zone 'Asia/Kolkata')::date - v.days_ago, 100, v.result, false
from (values ('1f000000-0000-0000-0000-000000000002', 0, 'outside'), ('1f000000-0000-0000-0000-000000000002', 0, 'inside'),
             ('1f000000-0000-0000-0000-000000000006', 0, 'outside'), ('1f000000-0000-0000-0000-000000000005', 10, 'inside'))
     as v (id, days_ago, result);

insert into public.training_levels (id, organisation_id, code, name, sequence) values
    ('8f000000-0000-0000-0000-000000000001', '2f000000-0000-0000-0000-000000000001', 'DASH_LEVEL', 'Dash Level', 1);
insert into public.training_requirements (id, organisation_id, level_id, category, title) values
    ('9f000000-0000-0000-0000-000000000001', '2f000000-0000-0000-0000-000000000001', '8f000000-0000-0000-0000-000000000001', 'knots_lashings', 'Reef knot');
insert into public.member_requirement_progress (member_id, requirement_id, status, completed_on) values
    ('6f000000-0000-0000-0000-000000000001', '9f000000-0000-0000-0000-000000000001', 'submitted', '2026-11-01'),
    ('6f000000-0000-0000-0000-000000000002', '9f000000-0000-0000-0000-000000000001', 'rework', null),
    ('6f000000-0000-0000-0000-000000000005', '9f000000-0000-0000-0000-000000000001', 'verified', '2026-11-01'),
    ('6f000000-0000-0000-0000-000000000006', '9f000000-0000-0000-0000-000000000001', 'submitted', '2026-11-01');

-- Documents: member 1 expiring in 10 days, member 5 expired, member 6
-- (other district) expiring, member 1 valid for a year, the leader's own
-- expiring in 5 days.
insert into public.documents (organisation_id, owner_type, member_id, leader_user_id, type_code, title, sensitive, status, expiry_date)
values
    ('2f000000-0000-0000-0000-000000000001', 'member', '6f000000-0000-0000-0000-000000000001', null, 'member_camp_permission', 'A', false, 'active', current_date + 10),
    ('2f000000-0000-0000-0000-000000000001', 'member', '6f000000-0000-0000-0000-000000000005', null, 'member_camp_permission', 'B', false, 'active', current_date - 3),
    ('2f000000-0000-0000-0000-000000000001', 'member', '6f000000-0000-0000-0000-000000000006', null, 'member_camp_permission', 'C', false, 'active', current_date + 10),
    ('2f000000-0000-0000-0000-000000000001', 'member', '6f000000-0000-0000-0000-000000000001', null, 'member_camp_permission', 'D', false, 'active', current_date + 365),
    ('2f000000-0000-0000-0000-000000000001', 'leader', null, '1f000000-0000-0000-0000-000000000002', 'leader_appointment', 'E', false, 'active', current_date + 5);

create function pg_temp.act_as(p_user uuid) returns void language sql as $$
    select set_config('request.jwt.claim.sub', p_user::text, true),
           set_config('request.jwt.claims', json_build_object('sub', p_user, 'role', 'authenticated')::text, true);
$$;

set local role authenticated;

-- District official: their district ---------------------------------------------

select pg_temp.act_as('1f000000-0000-0000-0000-000000000001');
create temp table pg_temp.d1 as select * from public.dashboard_metrics();
select extensions.is((select members_active from pg_temp.d1), 4, 'active members in the district (inactive left out)');
select extensions.is((select array[scouts, guides] from pg_temp.d1), array[3, 1], 'scouts and guides by unit section');
select extensions.is((select leaders from pg_temp.d1), 3, 'leaders who should check in');
select extensions.is((select leaders_at_school_today from pg_temp.d1), 1, 'one leader at the school today');
select extensions.is((select leaders_without_check_in_7_days from pg_temp.d1), 1, 'a leader with no check-in in the last 7 days');
select extensions.is((select leader_days_to_check_this_month from pg_temp.d1), 1, 'a day with only a check-in from outside is to be checked');
select extensions.is((select training_waiting from pg_temp.d1), 2, 'requirements waiting for review in the district');
select extensions.is((select training_rework from pg_temp.d1), 1, 'and sent back for rework');
select extensions.is((select array[documents_expiring, documents_expired] from pg_temp.d1), array[2, 1],
    'documents expiring within 30 days (the leader''s too) and expired');

-- Unit leader, for their unit -------------------------------------------------

select pg_temp.act_as('1f000000-0000-0000-0000-000000000002');
create temp table pg_temp.ua as select * from public.dashboard_metrics('5f000000-0000-0000-0000-00000000000a');
select extensions.is((select members_active from pg_temp.ua), 3, 'the unit leader sees their unit''s members');
select extensions.ok((select leaders is null and leaders_at_school_today is null from pg_temp.ua),
    'a unit''s numbers have no leaders'' attendance');
select extensions.is((select array[documents_expiring, documents_expired] from pg_temp.ua), array[2, 0],
    'their member''s and their own expiring documents');
select extensions.is((select members_active from public.dashboard_metrics('5f000000-0000-0000-0000-00000000000b')), 0,
    'nothing for a unit that is not theirs');
select extensions.is((select members_active from public.dashboard_metrics()), 3,
    'without a unit, still only their own area');
select extensions.ok((select leaders is null from public.dashboard_metrics()), 'and never other leaders'' attendance');

-- Other roles -----------------------------------------------------------------

select pg_temp.act_as('1f000000-0000-0000-0000-000000000003');
select extensions.is((select array[members_active, training_waiting, documents_expiring, leaders]
                      from public.dashboard_metrics()),
    array[1, 1, 1, 0], 'another district sees only its own numbers');

select pg_temp.act_as('1f000000-0000-0000-0000-000000000004');
create temp table pg_temp.sec as select * from public.dashboard_metrics();
select extensions.ok((select members_active is null from pg_temp.sec), 'the Secretary gets no member numbers (null, not 0)');
select extensions.ok((select leaders is null and leaders_at_school_today is null from pg_temp.sec),
    'nor leaders'' attendance');
select extensions.ok((select training_waiting is null and documents_expiring is null from pg_temp.sec),
    'nor training or documents');

reset role;
set local role anon;
select extensions.throws_ok($$select * from public.dashboard_metrics()$$, '42501', null, 'not open to anon');
reset role;

update auth.users set banned_until = 'infinity' where id = '1f000000-0000-0000-0000-000000000001';
set local role authenticated;
select pg_temp.act_as('1f000000-0000-0000-0000-000000000001');
select extensions.throws_ok($$select * from public.dashboard_metrics()$$, '42501', null, 'nor to a deactivated user');
reset role;
select extensions.is(
    (select count(*)::integer from pg_proc where proname = 'dashboard_metrics' and prosecdef), 1,
    'runs with definer rights and checks each row itself');

select * from extensions.finish();
rollback;
