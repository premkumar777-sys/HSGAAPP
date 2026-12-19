-- In-portal notifications (PRD §22), starting with attendance exceptions,
-- and today's attendance summary for the dashboard.
--
-- Notifications are created only by the database (triggers / security
-- definer functions). A user reads and marks only their own.

-- ---------------------------------------------------------------------------
-- 1. Notifications
-- ---------------------------------------------------------------------------

create table public.notifications (
    id uuid primary key default gen_random_uuid(),
    organisation_id uuid not null references public.organisations (id) on delete restrict,
    user_id uuid not null references auth.users (id) on delete cascade,
    kind text not null,
    title text not null,
    body text not null,
    -- A path inside the portal, never an outside address.
    link text,
    entity_type text,
    entity_id uuid,
    created_at timestamptz not null default now(),
    read_at timestamptz,
    constraint notifications_kind_valid check (kind in ('attendance_exception')),
    constraint notifications_title_length check (char_length(title) between 1 and 120),
    constraint notifications_body_length check (char_length(body) between 1 and 500),
    constraint notifications_link_internal check (link is null or link ~ '^/[A-Za-z0-9/_?=&-]*$')
);

create index notifications_user_created_idx on public.notifications (user_id, created_at desc);
create index notifications_user_unread_idx on public.notifications (user_id) where read_at is null;

alter table public.notifications enable row level security;

revoke all on public.notifications from public, anon, authenticated;
grant select on public.notifications to authenticated;

create policy notifications_select_own
    on public.notifications for select to authenticated
    using (user_id = (select auth.uid()) and private.is_active_user());

/** Mark the caller's notifications read: the given ones, or all when p_ids is null. Returns how many changed. */
create function public.mark_notifications_read(p_ids uuid[] default null)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_count integer;
begin
    if not private.is_active_user() then
        raise exception 'Not signed in' using errcode = '42501';
    end if;
    update public.notifications
    set read_at = now()
    where user_id = auth.uid()
      and read_at is null
      and (p_ids is null or id = any (p_ids));
    get diagnostics v_count = row_count;
    return v_count;
end;
$$;

revoke all on function public.mark_notifications_read(uuid[]) from public, anon;
grant execute on function public.mark_notifications_read(uuid[]) to authenticated;

-- ---------------------------------------------------------------------------
-- 2. Who should hear about something in a unit
-- ---------------------------------------------------------------------------

/** Active users whose role grants the permission over the given place (exact coverage, as has_permission_over). */
create function private.users_with_permission_over(
    p_permission_code text,
    p_organisation_id uuid,
    p_district_id uuid,
    p_school_id uuid,
    p_unit_id uuid
)
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $$
    select distinct assignment.user_id
    from public.user_assignments as assignment
    join public.role_permissions as role_permission on role_permission.role_id = assignment.role_id
    join public.permissions as permission on permission.id = role_permission.permission_id
    join auth.users as auth_user on auth_user.id = assignment.user_id
    where permission.code = p_permission_code
      and assignment.organisation_id = p_organisation_id
      and (assignment.district_id is null or assignment.district_id = p_district_id)
      and (assignment.school_id is null or assignment.school_id = p_school_id)
      and (assignment.unit_id is null or assignment.unit_id = p_unit_id)
      and auth_user.deleted_at is null
      and (auth_user.banned_until is null or auth_user.banned_until <= now());
$$;

revoke all on function private.users_with_permission_over(text, uuid, uuid, uuid, uuid)
    from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 3. Attendance exception → notify those who can correct attendance there
-- ---------------------------------------------------------------------------

create function private.notify_attendance_exception()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_unit_name text;
    v_school_name text;
    v_title text;
    v_body text;
begin
    select u.name, s.name into v_unit_name, v_school_name
    from public.units as u
    join public.schools as s on s.id = u.school_id
    where u.id = new.unit_id;

    v_title := left(case when new.blocked then 'Roll refused: ' else 'Roll flagged: ' end
                    || v_unit_name, 120);
    v_body := left(
        v_school_name || ', ' || to_char(new.session_date, 'DD Mon YYYY') || '. '
        || coalesce(new.attempted_by_name, 'A leader')
        || case
               when new.reason = 'no_location' then ' submitted without a location'
               else ' was about ' || round(new.distance_m)::text || ' m from the school (limit '
                    || new.geofence_radius_m::text || ' m)'
           end
        || case when new.location_mocked then ', and the phone reported a test (mocked) location' else '' end
        || case when new.blocked then '. The roll was not accepted.' else '. The roll was accepted and flagged.' end,
        500);

    insert into public.notifications (organisation_id, user_id, kind, title, body, link, entity_type, entity_id)
    select new.organisation_id, recipient, 'attendance_exception', v_title, v_body,
           case when new.session_id is null then '/attendance?tab=exceptions'
                else '/attendance/' || new.session_id::text end,
           'attendance_exception', new.id
    from private.users_with_permission_over(
        'attendance.correct', new.organisation_id, new.district_id, new.school_id, new.unit_id) as recipient
    where recipient is distinct from new.attempted_by;

    return new;
end;
$$;

revoke all on function private.notify_attendance_exception() from public, anon, authenticated;

create trigger attendance_exceptions_notify
after insert on public.attendance_exceptions
for each row execute function private.notify_attendance_exception();

-- ---------------------------------------------------------------------------
-- 4. Today's attendance by unit (runs as the caller: RLS decides the scope)
-- ---------------------------------------------------------------------------

create function public.attendance_today()
returns table (
    unit_id uuid,
    unit_name text,
    school_name text,
    active_members integer,
    session_id uuid,
    submitted_at timestamptz,
    geofence_result text
)
language sql
stable
security invoker
set search_path = ''
as $$
    with today as (select (now() at time zone 'Asia/Kolkata')::date as d)
    select u.id, u.name, s.name,
           (select count(*)::integer from public.members as m
             where m.unit_id = u.id and m.status = 'active'),
           latest.id, latest.submitted_at, latest.geofence_result
    from public.units as u
    join public.schools as s on s.id = u.school_id
    left join lateral (
        select a.id, a.submitted_at, a.geofence_result
        from public.attendance_sessions as a, today
        where a.unit_id = u.id and a.session_date = today.d
        order by a.submitted_at desc
        limit 1
    ) as latest on true
    where private.has_permission_over('attendance.read', u.organisation_id, u.district_id, u.school_id, u.id)
    order by (latest.id is not null), s.name, u.name;
$$;

revoke all on function public.attendance_today() from public, anon;
grant execute on function public.attendance_today() to authenticated;
