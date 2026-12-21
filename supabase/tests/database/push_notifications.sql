begin;

create extension if not exists pgtap with schema extensions;

select extensions.plan(32);

-- Synthetic fixtures only.
insert into auth.users (id, email, raw_app_meta_data, raw_user_meta_data) values
    ('18000000-0000-0000-0000-000000000001', 'one@push.test.invalid', '{}', '{}'),
    ('18000000-0000-0000-0000-000000000002', 'two@push.test.invalid', '{}', '{}'),
    ('18000000-0000-0000-0000-000000000003', 'banned@push.test.invalid', '{}', '{}');

insert into public.organisations (id, name, code) values
    ('28000000-0000-0000-0000-000000000001', 'Fictional Organisation P', 'PSH-A');

create function pg_temp.act_as(p_user uuid) returns void language sql as $$
    select set_config('request.jwt.claim.sub', p_user::text, true),
           set_config('request.jwt.claims',
               json_build_object('sub', p_user, 'role', 'authenticated')::text, true);
$$;

create function pg_temp.notify(p_user uuid, p_kind text, p_title text, p_body text) returns void language sql as $$
    insert into public.notifications (organisation_id, user_id, kind, title, body)
    values ('28000000-0000-0000-0000-000000000001', p_user, p_kind, p_title, p_body);
$$;

-- The messages queued for sending, newest request last.
create function pg_temp.sent() returns jsonb language sql as $$
    select coalesce(jsonb_agg(m.value order by q.id, m.ordinality), '[]'::jsonb)
    from net.http_request_queue as q
    cross join lateral jsonb_array_elements(convert_from(q.body, 'UTF8')::jsonb) with ordinality as m (value, ordinality)
    where q.url = 'https://exp.host/--/api/v2/push/send';
$$;

create function pg_temp.clear_queue() returns void language sql as $$
    delete from net.http_request_queue;
    delete from private.push_sends;
$$;

select pg_temp.clear_queue();

-- ---------------------------------------------------------------------------
-- Registering a phone
-- ---------------------------------------------------------------------------

set local role authenticated;
select pg_temp.act_as('18000000-0000-0000-0000-000000000001');

select lives_ok($$select public.register_push_device('ExponentPushToken[aaaaaaaaaaaaaaaaaaaa]', 'android')$$,
    'a signed-in user registers their phone');
select lives_ok($$select public.register_push_device('ExponentPushToken[aaaaaaaaaaaaaaaaaaaa]', 'android')$$,
    'registering the same phone again is fine');
select throws_ok($$select public.register_push_device('https://evil.example/hook', 'android')$$,
    '22023', 'This is not a push address from the HSGA app.', 'only Expo push addresses are accepted');
select throws_ok($$select public.register_push_device('ExponentPushToken[bbbbbbbbbbbbbbbbbbbb]', 'windows')$$,
    '22023', 'Unknown phone type.', 'unknown phone types are refused');
select throws_ok($$select * from public.push_devices$$, '42501', null,
    'users cannot read the phone list directly');

select pg_temp.act_as('18000000-0000-0000-0000-000000000002');
select lives_ok($$select public.register_push_device('ExpoPushToken[cccccccccccccccccccc]', 'ios')$$,
    'a second user registers their phone');
-- Unregistering someone else's phone does nothing.
select public.unregister_push_device('ExponentPushToken[aaaaaaaaaaaaaaaaaaaa]');

reset role;
select is((select count(*)::integer from public.push_devices), 2, 'two phones are registered');
select is((select user_id::text from public.push_devices where token = 'ExponentPushToken[aaaaaaaaaaaaaaaaaaaa]'),
    '18000000-0000-0000-0000-000000000001', 'another user cannot remove my phone');

set local role anon;
select throws_ok($$select public.register_push_device('ExponentPushToken[dddddddddddddddddddd]', 'android')$$,
    '42501', null, 'signed-out callers cannot register');
reset role;

-- A phone that changes hands moves to the new user.
set local role authenticated;
select pg_temp.act_as('18000000-0000-0000-0000-000000000002');
select public.register_push_device('ExponentPushToken[aaaaaaaaaaaaaaaaaaaa]', 'android');
reset role;
select is((select user_id::text from public.push_devices where token = 'ExponentPushToken[aaaaaaaaaaaaaaaaaaaa]'),
    '18000000-0000-0000-0000-000000000002', 'the phone moves to the user now signed in on it');
set local role authenticated;
select pg_temp.act_as('18000000-0000-0000-0000-000000000001');
select public.register_push_device('ExponentPushToken[aaaaaaaaaaaaaaaaaaaa]', 'android');
reset role;

-- At most 10 phones per user: the oldest drops off.
update public.push_devices set last_seen_at = now() - interval '1 hour'
where token = 'ExponentPushToken[aaaaaaaaaaaaaaaaaaaa]';
set local role authenticated;
select pg_temp.act_as('18000000-0000-0000-0000-000000000001');
select public.register_push_device('ExponentPushToken[extra' || g || 'xxxxxxxxxxxxx]', 'android')
from generate_series(1, 10) as g;
reset role;
select is((select count(*)::integer from public.push_devices
           where user_id = '18000000-0000-0000-0000-000000000001'), 10, 'a user keeps at most 10 phones');
select ok(not exists (select 1 from public.push_devices where token = 'ExponentPushToken[aaaaaaaaaaaaaaaaaaaa]'),
    'the least recently seen phone is dropped');
delete from public.push_devices where token like 'ExponentPushToken[extra%';
select pg_temp.clear_queue();

-- Unregistering on sign-out.
set local role authenticated;
select pg_temp.act_as('18000000-0000-0000-0000-000000000001');
select public.register_push_device('ExponentPushToken[aaaaaaaaaaaaaaaaaaaa]', 'android');
select public.register_push_device('ExponentPushToken[zzzzzzzzzzzzzzzzzzzz]', 'android');
select lives_ok($$select public.unregister_push_device('ExponentPushToken[zzzzzzzzzzzzzzzzzzzz]')$$,
    'a user removes their own phone');
reset role;
select ok(not exists (select 1 from public.push_devices where token = 'ExponentPushToken[zzzzzzzzzzzzzzzzzzzz]'),
    'the removed phone is gone');

-- ---------------------------------------------------------------------------
-- Sending
-- ---------------------------------------------------------------------------

select pg_temp.notify('18000000-0000-0000-0000-000000000001', 'event', 'Camp duty: Winter Camp',
    'You are on the staff of Winter Camp, 5 Jan 2027 at Fictional Ground.');
select is(jsonb_array_length(pg_temp.sent()), 1, 'a notification sends one push to the phone');
select is(pg_temp.sent() -> 0 ->> 'to', 'ExponentPushToken[aaaaaaaaaaaaaaaaaaaa]', 'to the recipient''s phone');
select is(pg_temp.sent() -> 0 ->> 'title', 'Camp duty: Winter Camp', 'camp pushes show the title');
select is(pg_temp.sent() -> 0 ->> 'body', 'You are on the staff of Winter Camp, 5 Jan 2027 at Fictional Ground.',
    'camp pushes show the text');
select ok(pg_temp.sent() -> 0 -> 'data' ? 'notificationId', 'the push carries the notification id to open it');
select is((select count(*)::integer from private.push_sends), 1, 'the send is kept to check the answer');
select pg_temp.clear_queue();

select pg_temp.notify('18000000-0000-0000-0000-000000000001', 'security_alert', 'Failed sign-ins: Leader X',
    '5 wrong passwords were tried for Leader X (last from network address 10.0.0.1).');
select is(pg_temp.sent() -> 0 ->> 'title', 'Security alert', 'security pushes show only a general title');
select ok(pg_temp.sent()::text !~ 'Leader X|10\.0\.0\.1', 'security pushes carry no name or network address');
select pg_temp.clear_queue();

select pg_temp.notify('18000000-0000-0000-0000-000000000001', 'attendance_exception', 'Outside the school: Leader Y',
    'Leader Y checked in 1.1 km from School Q.');
select is(pg_temp.sent() -> 0 ->> 'title', 'Attendance alert', 'attendance pushes show only a general title');
select ok(pg_temp.sent()::text !~ 'Leader Y|School Q', 'attendance pushes carry no names');
select pg_temp.clear_queue();

-- Several notifications in one statement: one request.
insert into public.notifications (organisation_id, user_id, kind, title, body)
select '28000000-0000-0000-0000-000000000001', u, 'document_expiry', 'Documents expiring soon', 'Upload a renewed copy.'
from unnest(array['18000000-0000-0000-0000-000000000001', '18000000-0000-0000-0000-000000000002',
                  '18000000-0000-0000-0000-000000000003']::uuid[]) as u;
select is((select count(*)::integer from net.http_request_queue), 1, 'one request carries many pushes');
select is(jsonb_array_length(pg_temp.sent()), 2, 'each user with a phone gets one push');
select pg_temp.clear_queue();

-- Blocked users get nothing.
insert into public.push_devices (token, user_id, platform)
values ('ExponentPushToken[bannedbannedbanned00]', '18000000-0000-0000-0000-000000000003', 'android');
update auth.users set banned_until = now() + interval '1 day' where id = '18000000-0000-0000-0000-000000000003';
select pg_temp.notify('18000000-0000-0000-0000-000000000003', 'event', 'Event approved: X', 'X is approved.');
select is(jsonb_array_length(pg_temp.sent()), 0, 'blocked users receive no pushes');

-- No phone: nothing is sent.
delete from public.push_devices where user_id = '18000000-0000-0000-0000-000000000002';
select pg_temp.notify('18000000-0000-0000-0000-000000000002', 'event', 'Event approved: X', 'X is approved.');
select is((select count(*)::integer from net.http_request_queue), 0, 'users without a phone cause no request');

-- ---------------------------------------------------------------------------
-- Cleaning up
-- ---------------------------------------------------------------------------

insert into public.push_devices (token, user_id, platform) values
    ('ExponentPushToken[gonegonegonegonegone]', '18000000-0000-0000-0000-000000000002', 'android'),
    ('ExponentPushToken[stillherestillhere00]', '18000000-0000-0000-0000-000000000002', 'android'),
    ('ExponentPushToken[oldoldoldoldoldold00]', '18000000-0000-0000-0000-000000000002', 'android');
update public.push_devices set last_seen_at = now() - interval '61 days'
where token = 'ExponentPushToken[oldoldoldoldoldold00]';
insert into private.push_sends (request_id, tokens)
values (-42, array['ExponentPushToken[gonegonegonegonegone]', 'ExponentPushToken[stillherestillhere00]']);
insert into net._http_response (id, status_code, content, created)
values (-42, 200, '{"data":[{"status":"error","message":"not registered","details":{"error":"DeviceNotRegistered"}},{"status":"ok","id":"x"}]}', now());

select private.clean_push_devices();
select ok(not exists (select 1 from public.push_devices where token = 'ExponentPushToken[gonegonegonegonegone]'),
    'phones the push service no longer knows are removed');
select ok(exists (select 1 from public.push_devices where token = 'ExponentPushToken[stillherestillhere00]'),
    'working phones stay');
select ok(not exists (select 1 from public.push_devices where token = 'ExponentPushToken[oldoldoldoldoldold00]'),
    'phones not seen for 60 days are removed');

-- ---------------------------------------------------------------------------
-- Privileges
-- ---------------------------------------------------------------------------

select ok(not has_function_privilege('anon', 'public.register_push_device(text, text)', 'execute')
      and not has_function_privilege('authenticated', 'private.clean_push_devices()', 'execute')
      and not has_function_privilege('authenticated', 'private.send_pushes()', 'execute'),
    'only the app functions are callable, and only when signed in');

select * from extensions.finish();
rollback;
