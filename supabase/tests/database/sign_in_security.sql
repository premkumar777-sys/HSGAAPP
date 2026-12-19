begin;

create extension if not exists pgtap with schema extensions;

select extensions.plan(24);

-- Synthetic fixtures only.
insert into auth.users (id, email, raw_app_meta_data, raw_user_meta_data) values
    ('1e000000-0000-0000-0000-000000000001', 'admin-a@signin.test.invalid', '{}', '{}'),
    ('1e000000-0000-0000-0000-000000000002', 'district-a@signin.test.invalid', '{}', '{}'),
    ('1e000000-0000-0000-0000-000000000003', 'leader-a@signin.test.invalid', '{}', '{}'),
    ('1e000000-0000-0000-0000-000000000004', 'admin-b@signin.test.invalid', '{}', '{}'),
    ('1e000000-0000-0000-0000-000000000005', 'banned-a@signin.test.invalid', '{}', '{}');

update public.profiles set display_name = 'Leader Signin A' where id = '1e000000-0000-0000-0000-000000000003';
update auth.users set banned_until = now() + interval '1 day' where id = '1e000000-0000-0000-0000-000000000005';

insert into public.organisations (id, name, code) values
    ('2e000000-0000-0000-0000-000000000001', 'Fictional Organisation Signin A', 'SIG-A'),
    ('2e000000-0000-0000-0000-000000000002', 'Fictional Organisation Signin B', 'SIG-B');
insert into public.districts (id, organisation_id, name, code) values
    ('3e000000-0000-0000-0000-000000000001', '2e000000-0000-0000-0000-000000000001', 'District SA', 'SA');

insert into public.user_assignments (user_id, role_id, organisation_id, district_id)
select u.id, r.id, u.org, u.district
from (values
    ('1e000000-0000-0000-0000-000000000001'::uuid, 'super_admin', '2e000000-0000-0000-0000-000000000001'::uuid, null::uuid),
    ('1e000000-0000-0000-0000-000000000002'::uuid, 'district_official', '2e000000-0000-0000-0000-000000000001'::uuid,
     '3e000000-0000-0000-0000-000000000001'::uuid),
    ('1e000000-0000-0000-0000-000000000003'::uuid, 'district_official', '2e000000-0000-0000-0000-000000000001'::uuid,
     '3e000000-0000-0000-0000-000000000001'::uuid),
    ('1e000000-0000-0000-0000-000000000004'::uuid, 'super_admin', '2e000000-0000-0000-0000-000000000002'::uuid, null::uuid),
    ('1e000000-0000-0000-0000-000000000005'::uuid, 'district_official', '2e000000-0000-0000-0000-000000000001'::uuid,
     '3e000000-0000-0000-0000-000000000001'::uuid)
) as u (id, role, org, district)
join public.roles as r on r.code = u.role;

create function pg_temp.act_as(p_user uuid) returns void language sql as $$
    select set_config('request.jwt.claim.sub', p_user::text, true),
           set_config('request.jwt.claims', json_build_object('sub', p_user, 'role', 'authenticated')::text, true);
$$;
create function pg_temp.from_address(p_ip text) returns void language sql as $$
    select set_config('request.headers',
        json_build_object('x-forwarded-for', p_ip || ', 10.0.0.1', 'user-agent', 'Fictional Test Browser')::text, true);
$$;
create function pg_temp.audits(p_action text) returns bigint language sql as $$
    select count(*) from public.audit_events
    where action = p_action and entity_id = '1e000000-0000-0000-0000-000000000003';
$$;
create function pg_temp.alerts(p_user uuid) returns bigint language sql as $$
    select count(*) from public.notifications where user_id = p_user and kind = 'security_alert';
$$;

-- Where a request came from ---------------------------------------------------

select extensions.is(private.request_client(), '{}'::jsonb, 'no request headers: nothing recorded');
select pg_temp.from_address('198.51.100.20');
select extensions.is(private.request_client(),
    '{"ip": "198.51.100.20", "user_agent": "Fictional Test Browser"}'::jsonb,
    'the first forwarded address and the browser name are read from the headers');
select set_config('request.headers', '{"x-forwarded-for": "not-an-address"}', true);
select extensions.is(private.request_client(), '{}'::jsonb, 'a malformed address is dropped');

-- Access -------------------------------------------------------------------------

set local role anon;
select set_config('request.jwt.claims', '{"role": "anon"}', true);
select extensions.throws_ok($$select public.record_sign_in('web')$$,
    '42501', null, 'anonymous visitors cannot record a sign-in');
select extensions.throws_ok($$select public.record_failed_sign_in('someone@signin.test.invalid', 'tablet')$$,
    '22023', 'Unknown app.', 'the app must be web or mobile');
select extensions.throws_ok($$select count(*) from private.sign_in_failures$$,
    '42501', null, 'failed attempts cannot be read by clients');

-- Failed sign-in to an unknown account ----------------------------------------

select pg_temp.from_address('198.51.100.21');
select extensions.lives_ok($$select public.record_failed_sign_in('nobody@signin.test.invalid', 'web')$$,
    'anonymous visitors can report a failed sign-in');
reset role;

select extensions.is(
    (select count(*) from private.sign_in_failures where ip = '198.51.100.21' and user_id is null),
    1::bigint, 'the attempt is kept without the address that was typed');

-- Failed sign-in to a known account -------------------------------------------

set local role anon;
select pg_temp.from_address('198.51.100.22');
select public.record_failed_sign_in('  Leader-A@Signin.Test.Invalid ', 'mobile');
reset role;

select extensions.is(pg_temp.audits('auth.sign_in_failed'), 1::bigint,
    'a failed sign-in to a known account is audited (case and spaces ignored)');
select extensions.is(
    (select (actor_user_id is null) and details = '{"app": "mobile", "ip": "198.51.100.22", "user_agent": "Fictional Test Browser"}'::jsonb
     from public.audit_events where action = 'auth.sign_in_failed' and entity_id = '1e000000-0000-0000-0000-000000000003'),
    true, 'with no actor, and with the app, address and browser');

set local role anon;
select public.record_failed_sign_in('leader-a@signin.test.invalid', 'mobile') from generate_series(1, 3);
reset role;
select extensions.is(pg_temp.alerts('1e000000-0000-0000-0000-000000000003'), 0::bigint,
    'four failures: no alert yet');

set local role anon;
select public.record_failed_sign_in('leader-a@signin.test.invalid', 'mobile');
reset role;
select extensions.is(pg_temp.alerts('1e000000-0000-0000-0000-000000000003'), 1::bigint,
    'the fifth failure in 15 minutes alerts the account owner');
select extensions.is(pg_temp.alerts('1e000000-0000-0000-0000-000000000001'), 1::bigint,
    'and the administrator over the account');
select extensions.is(
    (select link from public.notifications where user_id = '1e000000-0000-0000-0000-000000000001' and kind = 'security_alert'),
    '/audit?module=auth&record=1e000000-0000-0000-0000-000000000003',
    'the administrator''s alert opens the account''s audit history');
select extensions.is(pg_temp.alerts('1e000000-0000-0000-0000-000000000002'), 0::bigint,
    'a district official (no users.manage) is not alerted');
select extensions.is(pg_temp.alerts('1e000000-0000-0000-0000-000000000004'), 0::bigint,
    'another organisation''s administrator is not alerted');
select extensions.is(pg_temp.audits('auth.sign_in_alert'), 1::bigint, 'the alert is audited');

set local role anon;
select public.record_failed_sign_in('leader-a@signin.test.invalid', 'mobile');
reset role;
select extensions.is(pg_temp.alerts('1e000000-0000-0000-0000-000000000001'), 1::bigint,
    'further failures within the hour send no second alert');

-- Caps and retention ------------------------------------------------------------

insert into private.sign_in_failures (ip, app) select '198.51.100.23', 'web' from generate_series(1, 50);
insert into private.sign_in_failures (ip, app, occurred_at) values ('198.51.100.24', 'web', now() - interval '100 days');
set local role anon;
select pg_temp.from_address('198.51.100.23');
select public.record_failed_sign_in('nobody@signin.test.invalid', 'web');
reset role;
select extensions.is((select count(*) from private.sign_in_failures where ip = '198.51.100.23'), 50::bigint,
    'reports beyond 50 per address in 10 minutes are ignored');

set local role anon;
select pg_temp.from_address('198.51.100.25');
select public.record_failed_sign_in('nobody@signin.test.invalid', 'web');
reset role;
select extensions.is((select count(*) from private.sign_in_failures where ip = '198.51.100.24'), 0::bigint,
    'attempts older than 90 days are removed');

insert into private.sign_in_failures (ip, app) select '198.51.100.25', 'web' from generate_series(1, 18);
set local role anon;
select public.record_failed_sign_in('nobody@signin.test.invalid', 'web');
reset role;
select extensions.is(
    (select count(*) from public.notifications
     where kind = 'security_alert' and title = 'Many failed sign-ins from one network'
       and user_id in ('1e000000-0000-0000-0000-000000000001', '1e000000-0000-0000-0000-000000000004')),
    2::bigint, '20 failures for unknown accounts from one address alert each organisation''s administrators');

-- Successful sign-in and sign-out ---------------------------------------------

set local role authenticated;
select pg_temp.act_as('1e000000-0000-0000-0000-000000000003');
select pg_temp.from_address('198.51.100.26');
select public.record_sign_in('web');
select public.record_sign_in('web');
reset role;
select extensions.is(
    (select count(*) from public.audit_events
     where action = 'auth.signed_in' and actor_user_id = '1e000000-0000-0000-0000-000000000003'
       and details ->> 'ip' = '198.51.100.26' and details ->> 'app' = 'web'),
    1::bigint, 'a sign-in is audited once, with its address and app');

set local role authenticated;
select pg_temp.act_as('1e000000-0000-0000-0000-000000000003');
select public.record_sign_out('web');
reset role;
select extensions.is(pg_temp.audits('auth.signed_out'), 1::bigint, 'a sign-out is audited');

set local role authenticated;
select pg_temp.act_as('1e000000-0000-0000-0000-000000000005');
select extensions.throws_ok($$select public.record_sign_in('web')$$,
    '42501', 'Not signed in', 'a blocked account cannot record a sign-in');
reset role;

select * from extensions.finish();
rollback;
