begin;

create extension if not exists pgtap with schema extensions;

select extensions.plan(39);

-- Synthetic fixtures only.
insert into auth.users (id, email, raw_app_meta_data, raw_user_meta_data) values
    ('1e100000-0000-0000-0000-000000000001', 'admin@twostep.test.invalid', '{}', '{}'),
    ('1e100000-0000-0000-0000-000000000002', 'district@twostep.test.invalid', '{}', '{}'),
    ('1e100000-0000-0000-0000-000000000003', 'leader@twostep.test.invalid', '{}', '{}'),
    ('1e100000-0000-0000-0000-000000000004', 'official@twostep.test.invalid', '{}', '{}');

insert into public.organisations (id, name, code) values
    ('2e100000-0000-0000-0000-000000000001', 'Fictional Organisation Two Step', 'TWS');
insert into public.districts (id, organisation_id, name, code) values
    ('3e100000-0000-0000-0000-000000000001', '2e100000-0000-0000-0000-000000000001', 'District Two Step', 'TS1');
insert into public.schools (id, organisation_id, district_id, name, code) values
    ('4e100000-0000-0000-0000-000000000001', '2e100000-0000-0000-0000-000000000001',
     '3e100000-0000-0000-0000-000000000001', 'School Two Step', 'TSS');
insert into public.units (id, organisation_id, district_id, school_id, name, code, wing) values
    ('5e100000-0000-0000-0000-000000000001', '2e100000-0000-0000-0000-000000000001', '3e100000-0000-0000-0000-000000000001',
     '4e100000-0000-0000-0000-000000000001', 'Unit Two Step', 'UTS', 'scouts');

insert into public.user_assignments (user_id, role_id, organisation_id, district_id, school_id, unit_id)
select u.id, r.id, '2e100000-0000-0000-0000-000000000001', u.district, u.school, u.unit
from (values
    ('1e100000-0000-0000-0000-000000000001'::uuid, 'super_admin', null::uuid, null::uuid, null::uuid),
    ('1e100000-0000-0000-0000-000000000002'::uuid, 'district_official', '3e100000-0000-0000-0000-000000000001'::uuid, null, null),
    ('1e100000-0000-0000-0000-000000000003'::uuid, 'scout_master', '3e100000-0000-0000-0000-000000000001'::uuid,
     '4e100000-0000-0000-0000-000000000001'::uuid, '5e100000-0000-0000-0000-000000000001'::uuid),
    ('1e100000-0000-0000-0000-000000000004'::uuid, 'state_official', null, null, null)
) as u (id, role, district, school, unit)
join public.roles as r on r.code = u.role;

-- The state official has set up an authenticator code.
insert into auth.mfa_factors (id, user_id, friendly_name, factor_type, status, created_at, updated_at, secret)
values ('7e100000-0000-0000-0000-000000000001', '1e100000-0000-0000-0000-000000000004', 'Phone', 'totp',
        'verified', now(), now(), 'FICTIONALSECRET');

create function pg_temp.act_as(p_user uuid, p_aal text default 'aal1') returns void language sql as $$
    select set_config('request.jwt.claim.sub', p_user::text, true),
           set_config('request.jwt.claims',
                      json_build_object('sub', p_user, 'role', 'authenticated', 'aal', p_aal)::text, true);
$$;

create function pg_temp.sees_district() returns boolean language sql as $$
    select exists (select 1 from public.districts where id = '3e100000-0000-0000-0000-000000000001');
$$;

grant execute on all functions in schema pg_temp to authenticated;

set local role authenticated;

-- Off by default ------------------------------------------------------------

select pg_temp.act_as('1e100000-0000-0000-0000-000000000002');
select extensions.ok(pg_temp.sees_district(), 'by default a district official needs no code');
select extensions.results_eq(
    $$select two_step_required, two_step_set_up, code_entered, web_idle_minutes, mobile_idle_minutes
      from public.my_sign_in_requirements()$$,
    $$values (false, false, false, 30, 10080)$$,
    'requirements: no code, default timeouts');

-- Anyone who has set up a code must enter it --------------------------------

select pg_temp.act_as('1e100000-0000-0000-0000-000000000004');
select extensions.ok(not pg_temp.sees_district(), 'with a code set up, nothing is readable before the code');
select extensions.is(
    (select count(*)::int from public.profiles where id = '1e100000-0000-0000-0000-000000000004'), 0,
    'not even their own profile');
select extensions.results_eq(
    $$select two_step_required, two_step_set_up, code_entered from public.my_sign_in_requirements()$$,
    $$values (true, true, false)$$,
    'requirements still answer before the code');
select extensions.throws_ok($$select public.record_sign_in('web')$$, '42501', null,
    'sign-in is not recorded before the code');

select pg_temp.act_as('1e100000-0000-0000-0000-000000000004', 'aal2');
select extensions.ok(pg_temp.sees_district(), 'after the code, access is normal');
select extensions.results_eq(
    $$select code_entered from public.my_sign_in_requirements()$$, $$values (true)$$, 'code_entered after the code');

-- Only organisation-level administrators change the rules -------------------

select pg_temp.act_as('1e100000-0000-0000-0000-000000000002');
select extensions.throws_ok(
    $$select public.get_security_settings('2e100000-0000-0000-0000-000000000001')$$, '42501', null,
    'a district official cannot read the settings');
select extensions.throws_ok(
    $$select public.set_two_step_required('2e100000-0000-0000-0000-000000000001', 'district_official', false)$$,
    '42501', null, 'nor change them');
select extensions.throws_ok(
    $$select public.set_session_timeouts('2e100000-0000-0000-0000-000000000001', 5, 15)$$, '42501', null,
    'nor change the timeouts');

select pg_temp.act_as('1e100000-0000-0000-0000-000000000001');
select extensions.is(
    (select (r ->> 'two_step_required')::boolean
     from jsonb_array_elements(public.get_security_settings('2e100000-0000-0000-0000-000000000001') -> 'roles') as r
     where r ->> 'code' = 'district_official'),
    false, 'settings list the roles, all off');
select extensions.throws_ok(
    $$select public.set_two_step_required('2e100000-0000-0000-0000-000000000001', 'no_such_role', true)$$,
    '22023', null, 'unknown roles are refused');
select extensions.lives_ok(
    $$select public.set_two_step_required('2e100000-0000-0000-0000-000000000001', 'district_official', true)$$,
    'the administrator turns it on for district officials');

-- A role that needs it -------------------------------------------------------

select pg_temp.act_as('1e100000-0000-0000-0000-000000000002');
select extensions.ok(not pg_temp.sees_district(), 'a district official without the code is refused');
select extensions.throws_ok(
    $$select * from public.dashboard_metrics()$$, '42501', null, 'functions refuse too');
select extensions.results_eq(
    $$select two_step_required, two_step_set_up from public.my_sign_in_requirements()$$,
    $$values (true, false)$$, 'requirements say: set up a code');
select pg_temp.act_as('1e100000-0000-0000-0000-000000000002', 'aal2');
select extensions.ok(pg_temp.sees_district(), 'with the code they are let in');

select pg_temp.act_as('1e100000-0000-0000-0000-000000000003');
select extensions.ok(pg_temp.sees_district(), 'other roles are not affected');

-- No self lock-out ------------------------------------------------------------

select pg_temp.act_as('1e100000-0000-0000-0000-000000000001');
select extensions.throws_ok(
    $$select public.set_two_step_required('2e100000-0000-0000-0000-000000000001', 'super_admin', true)$$,
    '22023', null, 'an administrator without a code cannot require it for their own role');

reset role;
insert into auth.mfa_factors (id, user_id, friendly_name, factor_type, status, created_at, updated_at, secret)
values ('7e100000-0000-0000-0000-000000000002', '1e100000-0000-0000-0000-000000000001', 'Phone', 'totp',
        'verified', now(), now(), 'FICTIONALSECRET');
set local role authenticated;

select pg_temp.act_as('1e100000-0000-0000-0000-000000000001', 'aal2');
select extensions.lives_ok(
    $$select public.set_two_step_required('2e100000-0000-0000-0000-000000000001', 'super_admin', true)$$,
    'with their own code set up, they can');
select extensions.lives_ok(
    $$select public.set_two_step_required('2e100000-0000-0000-0000-000000000001', 'district_official', false)$$,
    'and turn it off for district officials');

select pg_temp.act_as('1e100000-0000-0000-0000-000000000002');
select extensions.ok(pg_temp.sees_district(), 'turned off: district officials are let in without a code');

-- Timeouts ---------------------------------------------------------------------

select pg_temp.act_as('1e100000-0000-0000-0000-000000000001', 'aal2');
select extensions.throws_ok(
    $$select public.set_session_timeouts('2e100000-0000-0000-0000-000000000001', 4, 1440)$$, '22023', null,
    'web timeout under 5 minutes is refused');
select extensions.throws_ok(
    $$select public.set_session_timeouts('2e100000-0000-0000-0000-000000000001', 30, 50000)$$, '22023', null,
    'mobile timeout over 30 days is refused');
select extensions.lives_ok(
    $$select public.set_session_timeouts('2e100000-0000-0000-0000-000000000001', 15, 1440)$$,
    'valid timeouts are saved');

select pg_temp.act_as('1e100000-0000-0000-0000-000000000002');
select extensions.results_eq(
    $$select web_idle_minutes, mobile_idle_minutes from public.my_sign_in_requirements()$$,
    $$values (15, 1440)$$, 'users get the organisation''s timeouts');

-- Wrong codes ---------------------------------------------------------------------

select pg_temp.act_as('1e100000-0000-0000-0000-000000000004');
select public.record_failed_two_step('web') from generate_series(1, 5);

select pg_temp.act_as('1e100000-0000-0000-0000-000000000001', 'aal2');
select extensions.throws_ok($$select public.record_failed_two_step('fax')$$, '22023', null, 'unknown app refused');

reset role;
select extensions.is(
    (select count(*)::int from public.audit_events
     where action = 'auth.two_step_failed' and entity_id = '1e100000-0000-0000-0000-000000000004'),
    5, 'each wrong code is audited');
select extensions.is(
    (select count(*)::int from public.notifications
     where user_id = '1e100000-0000-0000-0000-000000000004' and title = 'Wrong two-step codes on your account'),
    1, 'five wrong codes alert the account owner once');
select extensions.is(
    (select count(*)::int from public.notifications
     where user_id = '1e100000-0000-0000-0000-000000000001' and title like 'Wrong two-step codes:%'),
    1, 'and the administrator over the account');
set local role authenticated;

-- Resets (lost phone) ---------------------------------------------------------------

select pg_temp.act_as('1e100000-0000-0000-0000-000000000003');
select extensions.ok(not public.can_reset_two_step('1e100000-0000-0000-0000-000000000004'),
    'a scout master cannot reset someone''s code');
select extensions.throws_ok(
    $$select public.record_two_step_reset('1e100000-0000-0000-0000-000000000004')$$, '42501', null,
    'nor record a reset');

select pg_temp.act_as('1e100000-0000-0000-0000-000000000001', 'aal2');
select extensions.ok(public.can_reset_two_step('1e100000-0000-0000-0000-000000000004'),
    'the administrator can reset it');
select extensions.ok(not public.can_reset_two_step('1e100000-0000-0000-0000-000000000001'),
    'but not their own');
select extensions.results_eq(
    $$select set_up, required from public.list_two_step_status('2e100000-0000-0000-0000-000000000001')
      where user_id = '1e100000-0000-0000-0000-000000000004'$$,
    $$values (true, true)$$, 'the Users page sees who has a code');
select public.record_two_step_reset('1e100000-0000-0000-0000-000000000004');

reset role;
select extensions.is(
    (select count(*)::int from public.notifications
     where user_id = '1e100000-0000-0000-0000-000000000004' and title = 'Your two-step sign-in was reset'),
    1, 'the user is told about the reset');
select extensions.ok(
    exists (select 1 from public.audit_events where action = 'auth.two_step_rule_changed')
    and exists (select 1 from public.audit_events where action = 'auth.timeouts_changed')
    and exists (select 1 from public.audit_events where action = 'auth.two_step_reset'),
    'rule changes, timeouts and resets are audited');

-- Not open to anon -------------------------------------------------------------------
set local role anon;
select extensions.throws_ok($$select * from public.my_sign_in_requirements()$$, '42501', null,
    'requirements are not open to anon');

reset role;
select * from extensions.finish();
rollback;
