begin;

create extension if not exists pgtap with schema extensions;

select extensions.plan(22);

-- Synthetic fixtures only.
insert into auth.users (id, email, raw_app_meta_data, raw_user_meta_data) values
    ('1b000000-0000-0000-0000-000000000001', 'sm@reports.test.invalid', '{}', '{}'),
    ('1b000000-0000-0000-0000-000000000002', 'district@reports.test.invalid', '{}', '{}'),
    ('1b000000-0000-0000-0000-000000000003', 'admin@reports.test.invalid', '{}', '{}');

insert into public.organisations (id, name, code) values
    ('2b000000-0000-0000-0000-000000000001', 'Fictional Organisation Reports', 'RPT-A');
-- The trigger gives the organisation its default levels; clear them so the
-- test controls exactly which mandatory requirements exist.
update public.training_levels set active = false where organisation_id = '2b000000-0000-0000-0000-000000000001';

insert into public.districts (id, organisation_id, name, code) values
    ('3b000000-0000-0000-0000-000000000001', '2b000000-0000-0000-0000-000000000001', 'District R1', 'R1'),
    ('3b000000-0000-0000-0000-000000000002', '2b000000-0000-0000-0000-000000000001', 'District R2', 'R2');
insert into public.schools (id, organisation_id, district_id, name, code, status, hsgauid, approved_at) values
    ('4b000000-0000-0000-0000-000000000001', '2b000000-0000-0000-0000-000000000001',
     '3b000000-0000-0000-0000-000000000001', 'School R1-A', 'SR1A', 'approved', 'RPT-S-1', now()),
    ('4b000000-0000-0000-0000-000000000002', '2b000000-0000-0000-0000-000000000001',
     '3b000000-0000-0000-0000-000000000001', 'School R1-B', 'SR1B', 'pending', null, null),
    ('4b000000-0000-0000-0000-000000000003', '2b000000-0000-0000-0000-000000000001',
     '3b000000-0000-0000-0000-000000000002', 'School R2-A', 'SR2A', 'approved', 'RPT-S-3', now());
insert into public.units (id, organisation_id, district_id, school_id, name, code, wing) values
    ('5b000000-0000-0000-0000-000000000001', '2b000000-0000-0000-0000-000000000001', '3b000000-0000-0000-0000-000000000001',
     '4b000000-0000-0000-0000-000000000001', 'Troop R1', 'RT1', 'scouts'),
    ('5b000000-0000-0000-0000-000000000002', '2b000000-0000-0000-0000-000000000001', '3b000000-0000-0000-0000-000000000001',
     '4b000000-0000-0000-0000-000000000001', 'Company R1', 'RC1', 'guides'),
    ('5b000000-0000-0000-0000-000000000003', '2b000000-0000-0000-0000-000000000001', '3b000000-0000-0000-0000-000000000002',
     '4b000000-0000-0000-0000-000000000003', 'Troop R2', 'RT2', 'scouts');

insert into public.members (id, organisation_id, district_id, school_id, unit_id, member_code,
                            full_name, gender, date_of_birth, consent_given_by, status) values
    ('6b000000-0000-0000-0000-000000000001', '2b000000-0000-0000-0000-000000000001', '3b000000-0000-0000-0000-000000000001',
     '4b000000-0000-0000-0000-000000000001', '5b000000-0000-0000-0000-000000000001', 'R-1', 'Reports Scout One', 'male',
     '2013-01-01', 'guardian', 'active'),
    ('6b000000-0000-0000-0000-000000000002', '2b000000-0000-0000-0000-000000000001', '3b000000-0000-0000-0000-000000000001',
     '4b000000-0000-0000-0000-000000000001', '5b000000-0000-0000-0000-000000000001', 'R-2', 'Reports Scout Two', 'male',
     '2013-01-01', 'guardian', 'active'),
    ('6b000000-0000-0000-0000-000000000003', '2b000000-0000-0000-0000-000000000001', '3b000000-0000-0000-0000-000000000001',
     '4b000000-0000-0000-0000-000000000001', '5b000000-0000-0000-0000-000000000002', 'R-3', 'Reports Guide Three', 'female',
     '2013-01-01', 'guardian', 'active'),
    ('6b000000-0000-0000-0000-000000000004', '2b000000-0000-0000-0000-000000000001', '3b000000-0000-0000-0000-000000000002',
     '4b000000-0000-0000-0000-000000000003', '5b000000-0000-0000-0000-000000000003', 'R-4', 'Reports Scout Four', 'male',
     '2013-01-01', 'guardian', 'inactive');

insert into public.user_assignments (user_id, role_id, organisation_id, district_id, school_id, unit_id)
select x.u, r.id, '2b000000-0000-0000-0000-000000000001', x.d, x.s, x.un
from (values
    ('1b000000-0000-0000-0000-000000000001'::uuid, 'scout_master', '3b000000-0000-0000-0000-000000000001'::uuid,
     '4b000000-0000-0000-0000-000000000001'::uuid, '5b000000-0000-0000-0000-000000000001'::uuid),
    ('1b000000-0000-0000-0000-000000000002'::uuid, 'district_official', '3b000000-0000-0000-0000-000000000001'::uuid, null, null),
    ('1b000000-0000-0000-0000-000000000003'::uuid, 'super_admin', null, null, null)
) as x (u, role, d, s, un)
join public.roles as r on r.code = x.role;

-- Two levels: L1 (two mandatory requirements, the second needs approval),
-- L2 (one mandatory). An optional requirement never blocks completion.
insert into public.training_levels (id, organisation_id, code, name, sequence, active) values
    ('7b000000-0000-0000-0000-000000000001', '2b000000-0000-0000-0000-000000000001', 'RL1', 'Level One', 91, true),
    ('7b000000-0000-0000-0000-000000000002', '2b000000-0000-0000-0000-000000000001', 'RL2', 'Level Two', 92, true);
insert into public.training_requirements (id, organisation_id, level_id, category, title, mandatory, requires_approval, sequence) values
    ('8b000000-0000-0000-0000-000000000001', '2b000000-0000-0000-0000-000000000001', '7b000000-0000-0000-0000-000000000001',
     'scouting_knowledge', 'Req one A', true, false, 1),
    ('8b000000-0000-0000-0000-000000000002', '2b000000-0000-0000-0000-000000000001', '7b000000-0000-0000-0000-000000000001',
     'first_aid', 'Req one B', true, true, 2),
    ('8b000000-0000-0000-0000-000000000003', '2b000000-0000-0000-0000-000000000001', '7b000000-0000-0000-0000-000000000001',
     'first_aid', 'Req one optional', false, false, 3),
    ('8b000000-0000-0000-0000-000000000004', '2b000000-0000-0000-0000-000000000001', '7b000000-0000-0000-0000-000000000002',
     'scouting_knowledge', 'Req two A', true, false, 1);

-- Scout One: L1 complete (A verified, B approved), L2 complete.
-- Scout Two: A verified, B only verified (needs approval) -> L1 not complete.
insert into public.member_requirement_progress (member_id, requirement_id, status, completed_on) values
    ('6b000000-0000-0000-0000-000000000001', '8b000000-0000-0000-0000-000000000001', 'verified', '2026-11-01'),
    ('6b000000-0000-0000-0000-000000000001', '8b000000-0000-0000-0000-000000000002', 'approved', '2026-11-02'),
    ('6b000000-0000-0000-0000-000000000001', '8b000000-0000-0000-0000-000000000004', 'verified', '2026-11-03'),
    ('6b000000-0000-0000-0000-000000000002', '8b000000-0000-0000-0000-000000000001', 'verified', '2026-11-01'),
    ('6b000000-0000-0000-0000-000000000002', '8b000000-0000-0000-0000-000000000002', 'verified', '2026-11-02');

-- Attendance: two rolls for Troop R1 in December, one in November.
insert into public.attendance_sessions (id, organisation_id, district_id, school_id, unit_id, session_date, title, geofence_result) values
    ('9b000000-0000-0000-0000-000000000001', '2b000000-0000-0000-0000-000000000001', '3b000000-0000-0000-0000-000000000001',
     '4b000000-0000-0000-0000-000000000001', '5b000000-0000-0000-0000-000000000001', '2026-12-01', 'Unit meeting', 'inside'),
    ('9b000000-0000-0000-0000-000000000002', '2b000000-0000-0000-0000-000000000001', '3b000000-0000-0000-0000-000000000001',
     '4b000000-0000-0000-0000-000000000001', '5b000000-0000-0000-0000-000000000001', '2026-12-08', 'Unit meeting', 'inside'),
    ('9b000000-0000-0000-0000-000000000003', '2b000000-0000-0000-0000-000000000001', '3b000000-0000-0000-0000-000000000001',
     '4b000000-0000-0000-0000-000000000001', '5b000000-0000-0000-0000-000000000001', '2026-11-10', 'Unit meeting', 'inside');
insert into public.attendance_records (session_id, member_id, status) values
    ('9b000000-0000-0000-0000-000000000001', '6b000000-0000-0000-0000-000000000001', 'present'),
    ('9b000000-0000-0000-0000-000000000001', '6b000000-0000-0000-0000-000000000002', 'absent'),
    ('9b000000-0000-0000-0000-000000000002', '6b000000-0000-0000-0000-000000000001', 'present'),
    ('9b000000-0000-0000-0000-000000000002', '6b000000-0000-0000-0000-000000000002', 'leave'),
    ('9b000000-0000-0000-0000-000000000003', '6b000000-0000-0000-0000-000000000001', 'absent');

create function pg_temp.act_as(p_user uuid) returns void language sql as $$
    select set_config('request.jwt.claim.sub', p_user::text, true),
           set_config('request.jwt.claims', json_build_object('sub', p_user, 'role', 'authenticated')::text, true);
$$;

-- Access and scope ----------------------------------------------------------

set local role anon;
select extensions.throws_ok($$select * from public.report_member_register('2026-12-01', '2026-12-31')$$,
    '42501', null, 'anonymous visitors cannot run reports');
select extensions.throws_ok($$select public.log_report_export('members', '{}', 1)$$,
    '42501', null, 'nor record exports');
reset role;

set local role authenticated;

select pg_temp.act_as('1b000000-0000-0000-0000-000000000001');
select extensions.results_eq(
    $$select member_code from public.report_member_register('2026-12-01', '2026-12-31')$$,
    $$values ('R-1'), ('R-2')$$,
    'a scout master''s register holds only their unit');
select extensions.is(
    (select count(*)::integer from public.report_badge_register()), 0, 'and their badge register is scoped too');

select pg_temp.act_as('1b000000-0000-0000-0000-000000000002');
select extensions.results_eq(
    $$select member_code from public.report_member_register('2026-12-01', '2026-12-31')$$,
    $$values ('R-3'), ('R-1'), ('R-2')$$,
    'a district official''s register holds their district, by school and unit');

select pg_temp.act_as('1b000000-0000-0000-0000-000000000003');
select extensions.is(
    (select count(*)::integer from public.report_member_register('2026-12-01', '2026-12-31')
     where district_name like 'District R%'),
    4, 'the Super Admin sees every district');

-- Training -------------------------------------------------------------------

select extensions.is(
    (select levels_completed || ' ' || highest_level from public.report_member_register('2026-12-01', '2026-12-31')
     where member_code = 'R-1'),
    '2 Level Two', 'levels are complete when every mandatory requirement is done; the highest is shown');
select extensions.is(
    (select levels_completed from public.report_member_register('2026-12-01', '2026-12-31') where member_code = 'R-2'),
    0, 'a requirement that needs approval is not complete when only verified');
select extensions.is(
    (select highest_level from public.report_member_register('2026-12-01', '2026-12-31') where member_code = 'R-3'),
    null, 'a member with no progress has no level');

-- Attendance -----------------------------------------------------------------

select extensions.is(
    (select present || '/' || absent || '/' || on_leave || ' ' || attendance_percentage
     from public.report_member_register('2026-12-01', '2026-12-31') where member_code = 'R-1'),
    '2/0/0 100.0', 'attendance counts only the chosen dates');
select extensions.is(
    (select present || '/' || absent || '/' || on_leave || ' ' || attendance_percentage
     from public.report_member_register('2026-12-01', '2026-12-31') where member_code = 'R-2'),
    '0/1/1 0.0', 'leave is left out of the percentage');
select extensions.is(
    (select attendance_percentage from public.report_member_register('2026-12-01', '2026-12-31')
     where member_code = 'R-3'),
    null, 'no rolls means no percentage, not zero');

-- Summary --------------------------------------------------------------------

select extensions.results_eq(
    $$select group_name, schools_approved, schools_pending, units, members_active, scouts, guides,
             members_with_level, rolls_taken, attendance_percentage
      from public.report_summary('district', '2026-12-01', '2026-12-31') where group_name like 'District R%'$$,
    $$values ('District R1'::text, 1, 1, 2, 3, 2, 1, 1, 2, 66.7::numeric),
             ('District R2'::text, 1, 0, 1, 0, 0, 0, 0, 0, null::numeric)$$,
    'the state summary totals each district (inactive members left out)');

select pg_temp.act_as('1b000000-0000-0000-0000-000000000002');
select extensions.results_eq(
    $$select group_name, district_name, members_active from public.report_summary('school', '2026-12-01', '2026-12-31')$$,
    $$values ('School R1-A'::text, 'District R1'::text, 3), ('School R1-B'::text, 'District R1'::text, 0)$$,
    'a district official sees their schools');
select extensions.results_eq(
    $$select group_name, school_name, members_active, rolls_taken
      from public.report_summary('unit', '2026-12-01', '2026-12-31')$$,
    $$values ('Company R1'::text, 'School R1-A'::text, 1, 0), ('Troop R1'::text, 'School R1-A'::text, 2, 2)$$,
    'and their units');
select extensions.throws_ok($$select * from public.report_summary('state', '2026-12-01', '2026-12-31')$$,
    '22023', 'Group by district, school or unit.', 'only district, school or unit grouping');
select extensions.throws_ok($$select * from public.report_summary('school', '2026-12-31', '2026-12-01')$$,
    '22023', 'Choose a start date on or before the end date.', 'dates must be in order');

-- Badge register ---------------------------------------------------------------

reset role;
insert into public.badges (id, organisation_id, code, name) values
    ('ab000000-0000-0000-0000-000000000001', '2b000000-0000-0000-0000-000000000001', 'RB1', 'Reports Badge');
insert into public.member_badges (member_id, badge_id, status, result, examiner_name, assessed_on, issued_on, badge_number) values
    ('6b000000-0000-0000-0000-000000000001', 'ab000000-0000-0000-0000-000000000001', 'issued', 'pass', 'Examiner R', '2026-12-01', '2026-12-02', 'RPT-B-1'),
    ('6b000000-0000-0000-0000-000000000003', 'ab000000-0000-0000-0000-000000000001', 'submitted', 'pass', 'Examiner R', '2026-12-01', null, null);
set local role authenticated;
select pg_temp.act_as('1b000000-0000-0000-0000-000000000001');
select extensions.is(
    (select array_agg(badge_number) from public.report_badge_register()),
    array['RPT-B-1'], 'the badge register lists issued badges only, in scope');

-- Export record --------------------------------------------------------------

select public.log_report_export('members', '{"from": "2026-12-01"}', 2);
reset role;
select extensions.is(
    (select details from public.audit_events
     where action = 'report.exported' and actor_user_id = '1b000000-0000-0000-0000-000000000001'),
    '{"rows": 2, "report": "members", "filters": {"from": "2026-12-01"}}'::jsonb,
    'an export is recorded with the report, filters and row count');
set local role authenticated;
select extensions.throws_ok($$select public.log_report_export('everything', '{}', 1)$$,
    '22023', 'Unknown report.', 'only known reports');
select extensions.throws_ok($$select public.log_report_export('members', '{}', -1)$$,
    '22023', 'Invalid row count.', 'row counts are checked');
select extensions.throws_ok($$select public.log_report_export('members', '[]', 1)$$,
    '22023', 'Invalid filters.', 'filters must be an object');

reset role;

select * from extensions.finish();
rollback;
