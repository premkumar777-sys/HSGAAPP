-- Sign-in security (PRD §22 "failed login / security alert", §23, §35).
--
-- On the free plan Supabase Auth offers no hook on password checks, and
-- triggers on auth.sessions / auth.users are no longer allowed, so:
--
-- * The apps record each successful sign-in and sign-out through
--   record_sign_in / record_sign_out. They run as the signed-in user, so
--   nobody can record an event for someone else.
-- * The sign-in screens report each wrong-password attempt through
--   record_failed_sign_in (callable before sign-in). Reports are capped per
--   network address so they cannot flood the database, and the reply never
--   says whether the account exists.
-- * Five failures for one account within 15 minutes alert the account
--   owner and the administrators (users.manage) over that account, at most
--   once an hour. Twenty failures for unknown accounts from one address
--   alert the organisation-level administrators.
--
-- Brute-force protection itself is Supabase Auth's per-address rate limit;
-- this is detection and record keeping. The network address and browser /
-- device name come from the request headers and are evidence, not proof.

-- ---------------------------------------------------------------------------
-- 1. Where a request came from
-- ---------------------------------------------------------------------------

/** {ip, user_agent} of the current API request, from its headers; empty outside a request. */
create function private.request_client()
returns jsonb
language plpgsql
stable
set search_path = ''
as $$
declare
    v_headers jsonb;
    v_ip text;
begin
    begin
        v_headers := nullif(current_setting('request.headers', true), '')::jsonb;
    exception when others then
        v_headers := null;
    end;
    if v_headers is null then
        return '{}'::jsonb;
    end if;

    -- The edge proxy's own header first; then the first forwarded address.
    v_ip := btrim(split_part(coalesce(v_headers ->> 'cf-connecting-ip', v_headers ->> 'x-real-ip',
                                      v_headers ->> 'x-forwarded-for', ''), ',', 1));
    begin
        v_ip := host(v_ip::inet);
    exception when others then
        v_ip := null;
    end;

    return jsonb_strip_nulls(jsonb_build_object(
        'ip', v_ip,
        'user_agent', nullif(left(btrim(v_headers ->> 'user-agent'), 200), '')
    ));
end;
$$;

revoke all on function private.request_client() from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 2. Failed attempts and alert throttling (no client access)
-- ---------------------------------------------------------------------------

create table private.sign_in_failures (
    id bigint generated always as identity primary key,
    -- Null when the email / member ID matched no account. What was typed is
    -- never stored.
    user_id uuid references auth.users (id) on delete cascade,
    ip text,
    app text not null,
    occurred_at timestamptz not null default now(),
    constraint sign_in_failures_app_valid check (app in ('web', 'mobile'))
);

create index sign_in_failures_user_idx on private.sign_in_failures (user_id, occurred_at desc);
create index sign_in_failures_ip_idx on private.sign_in_failures (ip, occurred_at desc);
create index sign_in_failures_occurred_idx on private.sign_in_failures (occurred_at);

create table private.sign_in_alerts (
    alert_key text primary key,
    last_sent_at timestamptz not null
);

revoke all on private.sign_in_failures, private.sign_in_alerts from public, anon, authenticated;

alter table public.notifications drop constraint notifications_kind_valid;
alter table public.notifications add constraint notifications_kind_valid
    check (kind in ('attendance_exception', 'security_alert'));

/** True (and recorded) when this alert has not been sent in the last hour. */
create function private.claim_sign_in_alert(p_key text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_claimed text;
begin
    insert into private.sign_in_alerts as a (alert_key, last_sent_at)
    values (p_key, now())
    on conflict (alert_key) do update
        set last_sent_at = excluded.last_sent_at
        where a.last_sent_at < now() - interval '1 hour'
    returning alert_key into v_claimed;
    return v_claimed is not null;
end;
$$;

revoke all on function private.claim_sign_in_alert(text) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 3. Successful sign-in and sign-out
-- ---------------------------------------------------------------------------

/** Audits a sign-in event for the caller in each organisation they hold a role in. */
create function private.record_session_event(p_action text, p_app text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_user uuid := auth.uid();
begin
    if not private.is_active_user() then
        raise exception 'Not signed in' using errcode = '42501';
    end if;
    if p_app is null or p_app not in ('web', 'mobile') then
        raise exception 'Unknown app.' using errcode = '22023';
    end if;

    -- One event a minute is enough; repeated calls add nothing.
    if exists (
        select 1 from public.audit_events
        where actor_user_id = v_user and action = p_action
          and occurred_at > now() - interval '1 minute'
    ) then
        return;
    end if;

    insert into public.audit_events (actor_user_id, organisation_id, action, entity_type, entity_id, details)
    select distinct on (a.organisation_id)
           v_user, a.organisation_id, p_action, 'auth_user', v_user,
           private.request_client() || jsonb_build_object('app', p_app)
    from public.user_assignments as a
    where a.user_id = v_user;
end;
$$;

revoke all on function private.record_session_event(text, text) from public, anon, authenticated;

/** Called by the apps right after a successful sign-in. */
create function public.record_sign_in(p_app text)
returns void
language sql
security definer
set search_path = ''
as $$
    select private.record_session_event('auth.signed_in', p_app);
$$;

/** Called by the apps just before signing out. */
create function public.record_sign_out(p_app text)
returns void
language sql
security definer
set search_path = ''
as $$
    select private.record_session_event('auth.signed_out', p_app);
$$;

revoke all on function public.record_sign_in(text), public.record_sign_out(text) from public, anon;
grant execute on function public.record_sign_in(text), public.record_sign_out(text) to authenticated;

-- ---------------------------------------------------------------------------
-- 4. Failed sign-in
-- ---------------------------------------------------------------------------

/**
 * Called by the sign-in screens when Supabase Auth refuses an email (or
 * member sign-in address) and password. Always returns nothing, whether or
 * not the account exists.
 */
create function public.record_failed_sign_in(p_identifier text, p_app text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_identifier text := lower(btrim(left(coalesce(p_identifier, ''), 320)));
    v_client jsonb := private.request_client();
    v_ip text := v_client ->> 'ip';
    v_user uuid;
    v_recent integer;
    v_name text;
begin
    if p_app is null or p_app not in ('web', 'mobile') then
        raise exception 'Unknown app.' using errcode = '22023';
    end if;
    if v_identifier = '' then
        return;
    end if;

    -- Caps: 50 reports per address per 10 minutes, 500 a minute overall.
    if v_ip is not null and (
        select count(*) from private.sign_in_failures
        where ip = v_ip and occurred_at > now() - interval '10 minutes'
    ) >= 50 then
        return;
    end if;
    if (select count(*) from private.sign_in_failures where occurred_at > now() - interval '1 minute') >= 500 then
        return;
    end if;

    -- Kept 90 days.
    delete from private.sign_in_failures where occurred_at < now() - interval '90 days';

    select u.id into v_user
    from auth.users as u
    where u.email = v_identifier and u.deleted_at is null;

    insert into private.sign_in_failures (user_id, ip, app) values (v_user, v_ip, p_app);

    if v_user is not null then
        -- Not signed in, so no actor.
        insert into public.audit_events (actor_user_id, organisation_id, action, entity_type, entity_id, details)
        select distinct on (a.organisation_id)
               null, a.organisation_id, 'auth.sign_in_failed', 'auth_user', v_user,
               v_client || jsonb_build_object('app', p_app)
        from public.user_assignments as a
        where a.user_id = v_user;

        select count(*) into v_recent
        from private.sign_in_failures
        where user_id = v_user and occurred_at > now() - interval '15 minutes';

        if v_recent >= 5 and private.claim_sign_in_alert('user:' || v_user::text) then
            select coalesce(nullif(p.display_name, ''), 'A user') into v_name
            from public.profiles as p where p.id = v_user;
            v_name := coalesce(v_name, 'A user');

            insert into public.audit_events (actor_user_id, organisation_id, action, entity_type, entity_id, details)
            select distinct on (a.organisation_id)
                   null, a.organisation_id, 'auth.sign_in_alert', 'auth_user', v_user,
                   jsonb_build_object('failures_15_min', v_recent) || v_client
            from public.user_assignments as a
            where a.user_id = v_user;

            -- The account owner.
            insert into public.notifications (organisation_id, user_id, kind, title, body, entity_type, entity_id)
            select distinct on (a.organisation_id)
                   a.organisation_id, v_user, 'security_alert', 'Failed sign-ins to your account',
                   v_recent::text || ' wrong passwords were tried for your account in the last 15 minutes. '
                   || 'If this was not you, change your password and tell your administrator.',
                   'auth_user', v_user
            from public.user_assignments as a
            where a.user_id = v_user;

            -- Administrators over any of the account's roles.
            insert into public.notifications (organisation_id, user_id, kind, title, body, link, entity_type, entity_id)
            select distinct on (a.organisation_id, admin_id)
                   a.organisation_id, admin_id, 'security_alert', left('Failed sign-ins: ' || v_name, 120),
                   left(v_recent::text || ' wrong passwords were tried for ' || v_name
                        || '''s account in the last 15 minutes'
                        || coalesce(' (last from network address ' || v_ip || ')', '')
                        || '. Check the audit log, and reset the password if needed.', 500),
                   '/audit?module=auth&record=' || v_user::text, 'auth_user', v_user
            from public.user_assignments as a
            cross join lateral private.users_with_permission_over(
                'users.manage', a.organisation_id, a.district_id, a.school_id, a.unit_id) as admin_id
            where a.user_id = v_user and admin_id <> v_user;
        end if;
    elsif v_ip is not null then
        select count(*) into v_recent
        from private.sign_in_failures
        where ip = v_ip and user_id is null and occurred_at > now() - interval '15 minutes';

        if v_recent >= 20 and private.claim_sign_in_alert('ip:' || v_ip) then
            insert into public.audit_events (actor_user_id, organisation_id, action, entity_type, entity_id, details)
            select null, o.id, 'auth.unknown_account_alert', 'sign_in', null,
                   jsonb_build_object('failures_15_min', v_recent) || v_client
            from public.organisations as o;

            insert into public.notifications (organisation_id, user_id, kind, title, body, link)
            select o.id, admin_id, 'security_alert', 'Many failed sign-ins from one network',
                   v_recent::text || ' sign-ins to accounts that do not exist came from network address '
                   || v_ip || ' in the last 15 minutes. Someone may be guessing addresses or member IDs.',
                   '/audit?module=auth'
            from public.organisations as o
            cross join lateral private.users_with_permission_over('users.manage', o.id, null, null, null) as admin_id;
        end if;
    end if;
end;
$$;

revoke all on function public.record_failed_sign_in(text, text) from public;
grant execute on function public.record_failed_sign_in(text, text) to anon, authenticated;

-- ---------------------------------------------------------------------------
-- 5. Password changes are audited too
-- ---------------------------------------------------------------------------

create or replace function public.complete_password_change()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
    if not private.is_active_user() then
        raise exception 'Not signed in' using errcode = '42501';
    end if;

    update public.profiles
    set must_change_password = false
    where id = auth.uid();

    insert into public.audit_events (actor_user_id, organisation_id, action, entity_type, entity_id, details)
    select distinct on (a.organisation_id)
           auth.uid(), a.organisation_id, 'auth.password_changed', 'auth_user', auth.uid(), private.request_client()
    from public.user_assignments as a
    where a.user_id = auth.uid();
end;
$$;
