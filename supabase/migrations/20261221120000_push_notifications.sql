-- Phone push notifications (PRD §22).
--
-- Every notification the database creates is also sent to the recipient's
-- phones through the Expo push service (which uses Firebase Cloud Messaging
-- for Android). The app registers its push address after sign-in and removes
-- it on sign-out.
--
-- What a push shows (agreed 21 Dec 2026, see docs/hsga-questions-and-limits.md):
-- * camps, events and documents: the notification's own title and text;
-- * security and attendance alerts, and anything new: a short general line
--   only, because they can name people or network addresses and a lock
--   screen can be seen by anyone nearby. The full message is in the app.
--
-- Pushes leave only after the transaction commits (pg_net queues them), so a
-- rolled-back change never sends anything.

create extension if not exists pg_net with schema extensions;

-- ---------------------------------------------------------------------------
-- 1. Phones that may receive pushes
-- ---------------------------------------------------------------------------

create table public.push_devices (
    token text primary key,
    user_id uuid not null references auth.users (id) on delete cascade,
    platform text not null,
    created_at timestamptz not null default now(),
    last_seen_at timestamptz not null default now(),
    constraint push_devices_token_format check (token ~ '^Expo(nent)?PushToken\[[A-Za-z0-9_-]{10,200}\]$'),
    constraint push_devices_platform_valid check (platform in ('android', 'ios'))
);

create index push_devices_user_idx on public.push_devices (user_id);

alter table public.push_devices enable row level security;
-- Only the functions below touch this table.
revoke all on public.push_devices from public, anon, authenticated;

/**
 * Called by the app after sign-in and on each launch. A phone that changes
 * hands moves to the new user. Keeps the 10 most recent phones per user.
 */
create function public.register_push_device(p_token text, p_platform text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
    if not private.is_active_user() then
        raise exception 'Not signed in' using errcode = '42501';
    end if;
    if p_token is null or p_token !~ '^Expo(nent)?PushToken\[[A-Za-z0-9_-]{10,200}\]$' then
        raise exception 'This is not a push address from the HSGA app.' using errcode = '22023';
    end if;
    if p_platform is null or p_platform not in ('android', 'ios') then
        raise exception 'Unknown phone type.' using errcode = '22023';
    end if;

    insert into public.push_devices (token, user_id, platform)
    values (p_token, auth.uid(), p_platform)
    on conflict (token) do update
        set user_id = excluded.user_id, platform = excluded.platform, last_seen_at = now(),
            created_at = case when public.push_devices.user_id = excluded.user_id
                              then public.push_devices.created_at else now() end;

    delete from public.push_devices
    where user_id = auth.uid()
      and token in (select d.token from public.push_devices as d
                    where d.user_id = auth.uid()
                    order by d.last_seen_at desc
                    offset 10);
end;
$$;

/** Called by the app on sign-out. Only removes the caller's own phone. */
create function public.unregister_push_device(p_token text)
returns void
language sql
security definer
set search_path = ''
as $$
    delete from public.push_devices where token = p_token and user_id = auth.uid();
$$;

revoke all on function public.register_push_device(text, text), public.unregister_push_device(text)
    from public, anon;
grant execute on function public.register_push_device(text, text), public.unregister_push_device(text)
    to authenticated;

-- ---------------------------------------------------------------------------
-- 2. Sending
-- ---------------------------------------------------------------------------

/** What the push shows for a notification (see the note at the top). */
create function private.push_text(p_kind text, p_title text, p_body text, out title text, out body text)
language sql
immutable
set search_path = ''
as $$
    select case when p_kind in ('event', 'document_expiry') then p_title
                when p_kind = 'security_alert' then 'Security alert'
                when p_kind = 'attendance_exception' then 'Attendance alert'
                else 'HSGA notification' end,
           case when p_kind in ('event', 'document_expiry') then left(p_body, 240)
                else 'Open the HSGA app for details.' end;
$$;

-- Sends waiting for their answer, to drop phones that no longer exist.
create table private.push_sends (
    request_id bigint primary key,
    tokens text[] not null,
    created_at timestamptz not null default now()
);

/** Statement trigger: one request per 100 pushes, to every active phone of each recipient. */
create function private.send_pushes()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_batch record;
    v_request bigint;
begin
    for v_batch in
        with messages as (
            select d.token,
                   jsonb_build_object(
                       'to', d.token,
                       'title', t.title,
                       'body', t.body,
                       'sound', 'default',
                       'priority', 'high',
                       'channelId', 'default',
                       'data', jsonb_build_object('notificationId', n.id)
                   ) as message,
                   row_number() over (order by n.created_at, n.id, d.token) as n
            from new_rows as n
            join public.push_devices as d on d.user_id = n.user_id
            join auth.users as u on u.id = n.user_id
            cross join lateral private.push_text(n.kind, n.title, n.body) as t
            where u.deleted_at is null
              and (u.banned_until is null or u.banned_until <= now())
        )
        select array_agg(token order by n) as tokens, jsonb_agg(message order by n) as messages
        from messages
        group by (n - 1) / 100
    loop
        v_request := net.http_post(
            url := 'https://exp.host/--/api/v2/push/send',
            body := v_batch.messages,
            headers := jsonb_build_object('Content-Type', 'application/json', 'Accept', 'application/json'),
            timeout_milliseconds := 10000
        );
        insert into private.push_sends (request_id, tokens) values (v_request, v_batch.tokens);
    end loop;
    return null;
end;
$$;

create trigger notifications_send_pushes
    after insert on public.notifications
    referencing new table as new_rows
    for each statement execute function private.send_pushes();

-- ---------------------------------------------------------------------------
-- 3. Cleaning up
-- ---------------------------------------------------------------------------

/**
 * Drops phones the push service says no longer exist (app uninstalled or
 * signed out without signal), and phones not seen for 60 days.
 */
create function private.clean_push_devices()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
    delete from public.push_devices as d
    using private.push_sends as s
    join net._http_response as r on r.id = s.request_id
    cross join lateral jsonb_array_elements(
        case when r.status_code = 200 and jsonb_typeof(r.content::jsonb -> 'data') = 'array'
             then r.content::jsonb -> 'data' else '[]'::jsonb end
    ) with ordinality as ticket (value, position)
    where ticket.value ->> 'status' = 'error'
      and ticket.value -> 'details' ->> 'error' = 'DeviceNotRegistered'
      and d.token = s.tokens[ticket.position];

    delete from private.push_sends as s
    where s.created_at < now() - interval '1 day'
       or exists (select 1 from net._http_response as r where r.id = s.request_id);

    delete from public.push_devices where last_seen_at < now() - interval '60 days';
end;
$$;

revoke all on function private.push_text(text, text, text), private.send_pushes(), private.clean_push_devices()
    from public, anon, authenticated;

select cron.schedule('push-device-cleanup', '*/15 * * * *', $$select private.clean_push_devices()$$);
