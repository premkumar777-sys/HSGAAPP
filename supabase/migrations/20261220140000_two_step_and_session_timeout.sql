-- Two-step sign-in and session timeouts (PRD §28: "OTP/MFA may be enabled
-- for privileged users", "session timeout and device/session management").
--
-- Two-step sign-in is a 6-digit code from an authenticator app (TOTP,
-- Supabase Auth MFA; free plan, no SMS). It is OFF by default. An
-- organisation-level administrator turns it on per role. Then:
--
-- * Anyone holding a role that needs it, and anyone who has set up a code
--   at all, must have entered a code in this session (JWT claim aal = aal2).
--   Until they do, private.is_active_user() is false, so every permission
--   check, row policy and function that relies on it refuses them. Hiding
--   screens is not the protection; this is.
-- * my_sign_in_requirements() is the one call that works before the code:
--   it tells the apps whether to ask for a code or to set one up.
--
-- Session timeouts: on the free plan Supabase cannot end idle sessions on
-- the server (that is a paid feature), so the apps sign out after the idle
-- time set here. "Sign out everywhere" revokes every refresh token.

-- ---------------------------------------------------------------------------
-- 1. Settings
-- ---------------------------------------------------------------------------

create table public.two_step_required_roles (
    organisation_id uuid not null references public.organisations (id) on delete cascade,
    role_id uuid not null references public.roles (id) on delete cascade,
    created_at timestamptz not null default now(),
    created_by uuid references auth.users (id) on delete set null,
    primary key (organisation_id, role_id)
);

create table public.session_settings (
    organisation_id uuid primary key references public.organisations (id) on delete cascade,
    web_idle_minutes integer not null default 30,
    mobile_idle_minutes integer not null default 10080,
    updated_at timestamptz not null default now(),
    updated_by uuid references auth.users (id) on delete set null,
    constraint session_settings_web_range check (web_idle_minutes between 5 and 480),
    constraint session_settings_mobile_range check (mobile_idle_minutes between 15 and 43200)
);

-- Read and changed only through the functions below.
alter table public.two_step_required_roles enable row level security;
alter table public.session_settings enable row level security;
revoke all on public.two_step_required_roles, public.session_settings from public, anon, authenticated;

-- Wrong codes, kept apart from wrong passwords: a wrong code means the
-- password was right.
create table private.two_step_failures (
    id bigint generated always as identity primary key,
    user_id uuid not null references auth.users (id) on delete cascade,
    ip text,
    app text not null,
    occurred_at timestamptz not null default now(),
    constraint two_step_failures_app_valid check (app in ('web', 'mobile'))
);
create index two_step_failures_user_time on private.two_step_failures (user_id, occurred_at);
revoke all on private.two_step_failures from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 2. Does this user need a code?
-- ---------------------------------------------------------------------------

/** True when the user has set up a code, or holds a role that needs one. */
create function private.two_step_required(p_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
    select exists (
               select 1 from auth.mfa_factors as f
               where f.user_id = p_user_id and f.factor_type = 'totp' and f.status = 'verified'
           )
        or exists (
               select 1
               from public.user_assignments as a
               join public.two_step_required_roles as r
                 on r.organisation_id = a.organisation_id and r.role_id = a.role_id
               where a.user_id = p_user_id
           );
$$;

revoke all on function private.two_step_required(uuid) from public, anon, authenticated;

/** Not deleted, not blocked: the account checks without the two-step part. */
create function private.is_unblocked_user()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
    select auth.uid() is not null
       and exists (
           select 1 from auth.users as u
           where u.id = auth.uid()
             and u.deleted_at is null
             and (u.banned_until is null or u.banned_until <= now())
       );
$$;

revoke all on function private.is_unblocked_user() from public, anon, authenticated;

-- Every permission check goes through this. Now it also needs the code
-- when the user must use one.
create or replace function private.is_active_user()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
    select private.is_unblocked_user()
       and (
           coalesce(auth.jwt() ->> 'aal', '') = 'aal2'
           or not private.two_step_required(auth.uid())
       );
$$;

-- ---------------------------------------------------------------------------
-- 3. What the apps ask right after the password (works before the code)
-- ---------------------------------------------------------------------------

create function public.my_sign_in_requirements()
returns table (
    two_step_required boolean,
    two_step_set_up boolean,
    code_entered boolean,
    web_idle_minutes integer,
    mobile_idle_minutes integer
)
language sql
stable
security definer
set search_path = ''
as $$
    select private.two_step_required(auth.uid()),
           exists (
               select 1 from auth.mfa_factors as f
               where f.user_id = auth.uid() and f.factor_type = 'totp' and f.status = 'verified'
           ),
           coalesce(auth.jwt() ->> 'aal', '') = 'aal2',
           -- Several organisations: the strictest setting wins.
           coalesce((select min(s.web_idle_minutes) from public.session_settings as s
                     where s.organisation_id in (select a.organisation_id from public.user_assignments as a
                                                 where a.user_id = auth.uid())), 30),
           coalesce((select min(s.mobile_idle_minutes) from public.session_settings as s
                     where s.organisation_id in (select a.organisation_id from public.user_assignments as a
                                                 where a.user_id = auth.uid())), 10080)
    where private.is_unblocked_user();
$$;

revoke all on function public.my_sign_in_requirements() from public, anon;
grant execute on function public.my_sign_in_requirements() to authenticated;

-- ---------------------------------------------------------------------------
-- 4. Settings for organisation-level administrators
-- ---------------------------------------------------------------------------

create function private.require_org_admin(p_organisation_id uuid)
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
    if not private.has_permission_over('users.manage', p_organisation_id, null, null, null) then
        raise exception 'Only state-level administrators can change sign-in security'
            using errcode = '42501';
    end if;
end;
$$;

revoke all on function private.require_org_admin(uuid) from public, anon, authenticated;

/** {web_idle_minutes, mobile_idle_minutes, roles: [{code, name, two_step_required}]} */
create function public.get_security_settings(p_organisation_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
    perform private.require_org_admin(p_organisation_id);
    return jsonb_build_object(
        'web_idle_minutes', coalesce((select s.web_idle_minutes from public.session_settings as s
                                      where s.organisation_id = p_organisation_id), 30),
        'mobile_idle_minutes', coalesce((select s.mobile_idle_minutes from public.session_settings as s
                                         where s.organisation_id = p_organisation_id), 10080),
        'roles', (
            select coalesce(jsonb_agg(jsonb_build_object(
                       'code', r.code,
                       'name', r.name,
                       'two_step_required', exists (
                           select 1 from public.two_step_required_roles as t
                           where t.organisation_id = p_organisation_id and t.role_id = r.id))
                   order by r.name), '[]'::jsonb)
            from public.roles as r
        )
    );
end;
$$;

create function public.set_two_step_required(p_organisation_id uuid, p_role_code text, p_required boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_role public.roles;
    v_changed integer;
begin
    perform private.require_org_admin(p_organisation_id);
    if p_required is null then
        raise exception 'Choose on or off.' using errcode = '22023';
    end if;
    select * into v_role from public.roles where code = p_role_code;
    if v_role.id is null then
        raise exception 'Unknown role.' using errcode = '22023';
    end if;

    if p_required then
        -- Turning it on for your own role before you have a code would cut
        -- you off in the middle of this session.
        if exists (select 1 from public.user_assignments as a
                   where a.user_id = auth.uid() and a.organisation_id = p_organisation_id
                     and a.role_id = v_role.id)
           and not exists (select 1 from auth.mfa_factors as f
                           where f.user_id = auth.uid() and f.factor_type = 'totp' and f.status = 'verified')
        then
            raise exception 'Set up two-step sign-in for your own account first (Account security).'
                using errcode = '22023';
        end if;
        insert into public.two_step_required_roles (organisation_id, role_id, created_by)
        values (p_organisation_id, v_role.id, auth.uid())
        on conflict do nothing;
    else
        delete from public.two_step_required_roles
        where organisation_id = p_organisation_id and role_id = v_role.id;
    end if;
    get diagnostics v_changed = row_count;

    if v_changed > 0 then
        perform private.audit(p_organisation_id, 'auth.two_step_rule_changed', 'role', v_role.id,
                              jsonb_build_object('role', v_role.name, 'required', p_required));
    end if;
end;
$$;

create function public.set_session_timeouts(
    p_organisation_id uuid,
    p_web_idle_minutes integer,
    p_mobile_idle_minutes integer
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_old public.session_settings;
begin
    perform private.require_org_admin(p_organisation_id);
    if p_web_idle_minutes is null or p_web_idle_minutes not between 5 and 480 then
        raise exception 'Web portal timeout must be 5 minutes to 8 hours.' using errcode = '22023';
    end if;
    if p_mobile_idle_minutes is null or p_mobile_idle_minutes not between 15 and 43200 then
        raise exception 'Mobile app timeout must be 15 minutes to 30 days.' using errcode = '22023';
    end if;

    select * into v_old from public.session_settings where organisation_id = p_organisation_id;
    if coalesce(v_old.web_idle_minutes, 30) = p_web_idle_minutes
       and coalesce(v_old.mobile_idle_minutes, 10080) = p_mobile_idle_minutes then
        return;
    end if;

    insert into public.session_settings as s
        (organisation_id, web_idle_minutes, mobile_idle_minutes, updated_at, updated_by)
    values (p_organisation_id, p_web_idle_minutes, p_mobile_idle_minutes, now(), auth.uid())
    on conflict (organisation_id) do update
        set web_idle_minutes = excluded.web_idle_minutes,
            mobile_idle_minutes = excluded.mobile_idle_minutes,
            updated_at = excluded.updated_at,
            updated_by = excluded.updated_by;

    perform private.audit(p_organisation_id, 'auth.timeouts_changed', 'organisation', p_organisation_id,
                          jsonb_build_object(
                              'old', jsonb_build_object('web_idle_minutes', coalesce(v_old.web_idle_minutes, 30),
                                                        'mobile_idle_minutes', coalesce(v_old.mobile_idle_minutes, 10080)),
                              'new', jsonb_build_object('web_idle_minutes', p_web_idle_minutes,
                                                        'mobile_idle_minutes', p_mobile_idle_minutes)));
end;
$$;

-- ---------------------------------------------------------------------------
-- 5. Setting up, wrong codes, resets
-- ---------------------------------------------------------------------------

/** Called by the apps after a code is set up and confirmed (the session is then aal2). */
create function public.record_two_step_set_up(p_app text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
    if not private.is_active_user() or coalesce(auth.jwt() ->> 'aal', '') <> 'aal2' then
        raise exception 'Not signed in' using errcode = '42501';
    end if;
    if p_app is null or p_app not in ('web', 'mobile') then
        raise exception 'Unknown app.' using errcode = '22023';
    end if;
    insert into public.audit_events (actor_user_id, organisation_id, action, entity_type, entity_id, details)
    select distinct on (a.organisation_id)
           auth.uid(), a.organisation_id, 'auth.two_step_set_up', 'auth_user', auth.uid(),
           private.request_client() || jsonb_build_object('app', p_app)
    from public.user_assignments as a
    where a.user_id = auth.uid();
end;
$$;

/**
 * Called by the code screens when a code is refused. The password was
 * right, so five wrong codes in 15 minutes alert the owner and the
 * administrators over the account (at most once an hour).
 */
create function public.record_failed_two_step(p_app text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_user uuid := auth.uid();
    v_client jsonb := private.request_client();
    v_recent integer;
    v_name text;
begin
    if not private.is_unblocked_user() then
        raise exception 'Not signed in' using errcode = '42501';
    end if;
    if p_app is null or p_app not in ('web', 'mobile') then
        raise exception 'Unknown app.' using errcode = '22023';
    end if;

    select count(*) into v_recent
    from private.two_step_failures
    where user_id = v_user and occurred_at > now() - interval '15 minutes';
    -- Cap: 30 reports per account per 15 minutes.
    if v_recent >= 30 then
        return;
    end if;

    delete from private.two_step_failures where occurred_at < now() - interval '90 days';
    insert into private.two_step_failures (user_id, ip, app) values (v_user, v_client ->> 'ip', p_app);
    v_recent := v_recent + 1;

    insert into public.audit_events (actor_user_id, organisation_id, action, entity_type, entity_id, details)
    select distinct on (a.organisation_id)
           v_user, a.organisation_id, 'auth.two_step_failed', 'auth_user', v_user,
           v_client || jsonb_build_object('app', p_app)
    from public.user_assignments as a
    where a.user_id = v_user;

    if v_recent >= 5 and private.claim_sign_in_alert('two_step:' || v_user::text) then
        select coalesce(nullif(p.display_name, ''), 'A user') into v_name
        from public.profiles as p where p.id = v_user;
        v_name := coalesce(v_name, 'A user');

        insert into public.audit_events (actor_user_id, organisation_id, action, entity_type, entity_id, details)
        select distinct on (a.organisation_id)
               null, a.organisation_id, 'auth.two_step_alert', 'auth_user', v_user,
               jsonb_build_object('failures_15_min', v_recent) || v_client
        from public.user_assignments as a
        where a.user_id = v_user;

        insert into public.notifications (organisation_id, user_id, kind, title, body, entity_type, entity_id)
        select distinct on (a.organisation_id)
               a.organisation_id, v_user, 'security_alert', 'Wrong two-step codes on your account',
               v_recent::text || ' wrong codes were entered after your correct password in the last 15 minutes. '
               || 'If this was not you, change your password now and tell your administrator.',
               'auth_user', v_user
        from public.user_assignments as a
        where a.user_id = v_user;

        insert into public.notifications (organisation_id, user_id, kind, title, body, link, entity_type, entity_id)
        select distinct on (a.organisation_id, admin_id)
               a.organisation_id, admin_id, 'security_alert', left('Wrong two-step codes: ' || v_name, 120),
               left(v_recent::text || ' wrong two-step codes were entered for ' || v_name
                    || '''s account in the last 15 minutes, after the correct password'
                    || coalesce(' (last from network address ' || (v_client ->> 'ip') || ')', '')
                    || '. The password may be known to someone else: reset it.', 500),
               '/audit?module=auth&record=' || v_user::text, 'auth_user', v_user
        from public.user_assignments as a
        cross join lateral private.users_with_permission_over(
            'users.manage', a.organisation_id, a.district_id, a.school_id, a.unit_id) as admin_id
        where a.user_id = v_user and admin_id <> v_user;
    end if;
end;
$$;

/** True when the caller manages users over at least one of the user's roles. */
create function public.can_reset_two_step(p_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
    select p_user_id is not null
       and p_user_id <> auth.uid()
       and exists (
           select 1 from public.user_assignments as a
           where a.user_id = p_user_id
             and private.has_permission_over('users.manage', a.organisation_id,
                                             a.district_id, a.school_id, a.unit_id)
       );
$$;

/**
 * Audit and notice after the reset-two-step function removed a user's codes
 * (lost phone). The user sets up a new code at their next sign-in.
 */
create function public.record_two_step_reset(p_user_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
    if not public.can_reset_two_step(p_user_id) then
        raise exception 'Not allowed to reset this user''s two-step sign-in' using errcode = '42501';
    end if;
    insert into public.audit_events (actor_user_id, organisation_id, action, entity_type, entity_id, details)
    select distinct on (a.organisation_id)
           auth.uid(), a.organisation_id, 'auth.two_step_reset', 'auth_user', p_user_id, private.request_client()
    from public.user_assignments as a
    where a.user_id = p_user_id;

    insert into public.notifications (organisation_id, user_id, kind, title, body, entity_type, entity_id)
    select distinct on (a.organisation_id)
           a.organisation_id, p_user_id, 'security_alert', 'Your two-step sign-in was reset',
           'An administrator removed your authenticator code. If your role needs two-step sign-in, '
           || 'you will set up a new code at your next sign-in. If you did not ask for this, tell your administrator.',
           'auth_user', p_user_id
    from public.user_assignments as a
    where a.user_id = p_user_id;
end;
$$;

/** Two-step state of every user with a role in the organisation (Users page). */
create function public.list_two_step_status(p_organisation_id uuid)
returns table (user_id uuid, set_up boolean, required boolean)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
    if not private.has_permission('users.manage', p_organisation_id) then
        raise exception 'Not allowed to manage users in this organisation' using errcode = '42501';
    end if;
    return query
    select u.user_id,
           exists (select 1 from auth.mfa_factors as f
                   where f.user_id = u.user_id and f.factor_type = 'totp' and f.status = 'verified'),
           private.two_step_required(u.user_id)
    from (select distinct a.user_id from public.user_assignments as a
          where a.organisation_id = p_organisation_id) as u;
end;
$$;

revoke all on function
    public.get_security_settings(uuid),
    public.set_two_step_required(uuid, text, boolean),
    public.set_session_timeouts(uuid, integer, integer),
    public.record_two_step_set_up(text),
    public.record_failed_two_step(text),
    public.can_reset_two_step(uuid),
    public.record_two_step_reset(uuid),
    public.list_two_step_status(uuid)
from public, anon;

grant execute on function
    public.get_security_settings(uuid),
    public.set_two_step_required(uuid, text, boolean),
    public.set_session_timeouts(uuid, integer, integer),
    public.record_two_step_set_up(text),
    public.record_failed_two_step(text),
    public.can_reset_two_step(uuid),
    public.record_two_step_reset(uuid),
    public.list_two_step_status(uuid)
to authenticated;
