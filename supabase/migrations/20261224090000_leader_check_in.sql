-- Leaders check in at the school; student attendance is removed.
--
-- HSGA, 24 Dec 2026: attendance of students is not needed. What is needed is
-- the Scout Master's or Guide Captain's own attendance, proved by their
-- phone's location at the school. Until now that was worked out from the
-- student rolls they took.
--
-- * leader_check_ins: one row per attempt, with the location read once when
--   the leader taps "Check in" (never in the background) and the server's
--   own check against the school's approved location. Rows are never changed.
-- * Student rolls, marks, corrections, percentages and every figure built on
--   them are dropped. The camp roll (event_attendance) is separate and stays.
-- * attendance_settings (warn or block, default radius) stays: check-ins and
--   the camp roll both use it. Late submission no longer exists.

-- Never throw away a roll somebody took: stop here if there is one.
do $$
begin
    if exists (select 1 from public.attendance_sessions)
       or exists (select 1 from public.attendance_exceptions) then
        raise exception 'Student attendance has been recorded in this database. Export it and decide before removing it.';
    end if;
end;
$$;

-- ---------------------------------------------------------------------------
-- 1. Permissions
-- ---------------------------------------------------------------------------

update public.permissions set description = 'View leaders'' check-ins in scope'
where code = 'attendance.read';
update public.permissions set code = 'attendance.check_in',
    description = 'Check in at the school with location evidence'
where code = 'attendance.take';
update public.permissions set code = 'attendance.review',
    description = 'Be told about check-ins outside the school area or without a location'
where code = 'attendance.correct';
update public.permissions set description = 'Change the check-in location policy'
where code = 'attendance.configure';

-- Only Scout Masters and Guide Captains check in. Super Admin holds every
-- permission, but checking in also needs an assignment at the school (below).
delete from public.role_permissions as rp
using public.permissions as p, public.roles as r
where p.id = rp.permission_id and r.id = rp.role_id
  and p.code = 'attendance.check_in' and r.code not in ('scout_master', 'guide_captain', 'super_admin');

-- ---------------------------------------------------------------------------
-- 2. Check-ins
-- ---------------------------------------------------------------------------

create table public.leader_check_ins (
    id uuid primary key default gen_random_uuid(),
    organisation_id uuid not null,
    district_id uuid not null,
    school_id uuid not null,
    user_id uuid references auth.users (id) on delete set null,
    -- Snapshots: the record still reads right after a move or a deleted account.
    user_name text not null,
    unit_names text not null,
    check_in_date date not null,
    checked_in_at timestamptz not null default now(),
    device_time timestamptz,
    device_info text,
    latitude numeric(9, 6),
    longitude numeric(9, 6),
    accuracy_m numeric(8, 1),
    location_mocked boolean,
    -- The school's location and radius as they were at the check-in.
    geofence_latitude numeric(9, 6),
    geofence_longitude numeric(9, 6),
    geofence_radius_m integer not null,
    distance_m numeric(10, 1),
    geofence_result text not null,
    blocked boolean not null,
    -- The leader was at the school: inside the area, with a real location.
    proven boolean not null generated always as
        (geofence_result = 'inside' and location_mocked is not true and not blocked) stored,
    constraint leader_check_ins_school
        foreign key (organisation_id, district_id, school_id)
        references public.schools (organisation_id, district_id, id) on delete restrict,
    constraint leader_check_ins_result_valid
        check (geofence_result in ('inside', 'outside', 'no_location', 'no_geofence')),
    constraint leader_check_ins_latitude_range check (latitude is null or latitude between -90 and 90),
    constraint leader_check_ins_longitude_range check (longitude is null or longitude between -180 and 180),
    constraint leader_check_ins_location_pair check ((latitude is null) = (longitude is null)),
    constraint leader_check_ins_device_info_length check (device_info is null or length(device_info) <= 200)
);

comment on table public.leader_check_ins is
    'Scout Masters'' and Guide Captains'' own attendance. One row per attempt; written only by public.check_in, never changed.';

-- One proven check-in per leader, school and day.
create unique index leader_check_ins_once_a_day
    on public.leader_check_ins (user_id, school_id, check_in_date) where proven;
create index leader_check_ins_user_date_idx on public.leader_check_ins (user_id, check_in_date);
create index leader_check_ins_school_date_idx on public.leader_check_ins (school_id, check_in_date);

alter table public.leader_check_ins enable row level security;
revoke all on public.leader_check_ins from anon, authenticated;
grant select on public.leader_check_ins to authenticated;
grant execute on function private.schools_with_permission(text) to authenticated;

-- Leaders see their own; officials see the schools in their area. A leader's
-- assignment is to a unit, so it never opens the rest of the school.
create policy leader_check_ins_select_own_or_scope
    on public.leader_check_ins for select to authenticated
    using (user_id = (select auth.uid())
           or school_id in (select private.schools_with_permission('attendance.read')));

-- ---------------------------------------------------------------------------
-- 3. Remove student attendance
-- ---------------------------------------------------------------------------

drop function public.attendance_context(uuid);
drop function public.submit_attendance(uuid, date, text, jsonb, jsonb);
drop function public.correct_attendance(uuid, text, text);
drop function public.attendance_percentages(date, date);
drop function public.attendance_session_summaries(date, date);
drop function public.attendance_today();
drop function public.report_summary(text, date, date);
drop function public.report_member_register(date, date);
drop function public.dashboard_metrics(uuid);

drop table public.attendance_exceptions;
drop table public.attendance_records;
drop table public.attendance_sessions;
drop function private.notify_attendance_exception();

-- Their alerts open pages that no longer exist.
delete from public.notifications where kind = 'attendance_exception';

-- ---------------------------------------------------------------------------
-- 4. Location policy, without late submission
-- ---------------------------------------------------------------------------

drop function public.update_attendance_settings(uuid, text, integer, integer);
drop function private.attendance_policy(uuid);
alter table public.attendance_settings drop column late_submission_days;
comment on table public.attendance_settings is
    'Per-organisation location policy for check-ins and the camp roll. No row = defaults (warn, 100 m).';

/** Settings for an organisation, with defaults when no row exists. */
create function private.attendance_policy(p_organisation_id uuid)
returns table (geofence_mode text, default_radius_m integer)
language sql
stable
security definer
set search_path = ''
as $$
    select coalesce(s.geofence_mode, 'warn'), coalesce(s.default_radius_m, 100)
    from (select 1) as one
    left join public.attendance_settings as s on s.organisation_id = p_organisation_id;
$$;

revoke all on function private.attendance_policy(uuid) from public, anon, authenticated;

create function public.update_attendance_settings(
    p_organisation_id uuid,
    p_geofence_mode text,
    p_default_radius_m integer
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_old jsonb;
    v_new jsonb := jsonb_build_object('geofence_mode', p_geofence_mode, 'default_radius_m', p_default_radius_m);
    v_changes jsonb;
begin
    if not private.has_permission_over('attendance.configure', p_organisation_id) then
        raise exception 'Not allowed to change attendance settings' using errcode = '42501';
    end if;
    select to_jsonb(p) into v_old from private.attendance_policy(p_organisation_id) as p;
    v_changes := private.diff(v_old, v_new);
    if v_changes -> 'new' = '{}'::jsonb then
        return;
    end if;

    insert into public.attendance_settings (organisation_id, geofence_mode, default_radius_m, updated_at, updated_by)
    values (p_organisation_id, p_geofence_mode, p_default_radius_m, now(), auth.uid())
    on conflict (organisation_id) do update set
        geofence_mode = excluded.geofence_mode,
        default_radius_m = excluded.default_radius_m,
        updated_at = excluded.updated_at,
        updated_by = excluded.updated_by;

    perform private.audit(p_organisation_id, 'attendance_settings.updated', 'organisation',
        p_organisation_id, v_changes);
end;
$$;

-- ---------------------------------------------------------------------------
-- 5. Checking in
-- ---------------------------------------------------------------------------

/** The units the caller leads: assigned to that unit, or to its whole school, with a role that checks in. */
create function private.my_check_in_units()
returns setof public.units
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
    if not private.is_active_user() then
        return;
    end if;
    return query
    select u.*
    from public.units as u
    where exists (
        select 1
        from public.user_assignments as a
        join public.role_permissions as rp on rp.role_id = a.role_id
        join public.permissions as p on p.id = rp.permission_id
        where a.user_id = auth.uid() and p.code = 'attendance.check_in'
          and a.school_id = u.school_id and (a.unit_id is null or a.unit_id = u.id)
    );
end;
$$;

revoke all on function private.my_check_in_units() from public, anon, authenticated;

/** What the phone shows before a check-in: the leader's schools, today's check-ins and this month's days. */
create function public.check_in_context()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
    v_today date := private.today_ist();
    v_schools jsonb;
    v_month jsonb;
begin
    if not private.is_active_user() then
        raise exception 'Not signed in' using errcode = '42501';
    end if;

    select coalesce(jsonb_agg(jsonb_build_object(
               'school_id', s.id, 'school_name', s.name, 'unit_names', mine.unit_names,
               'latitude', s.latitude, 'longitude', s.longitude,
               'radius_m', coalesce(s.attendance_radius_m, policy.default_radius_m),
               'geofence_mode', policy.geofence_mode,
               'today', (select coalesce(jsonb_agg(jsonb_build_object(
                                    'checked_in_at', c.checked_in_at, 'geofence_result', c.geofence_result,
                                    'distance_m', c.distance_m, 'blocked', c.blocked, 'proven', c.proven)
                                    order by c.checked_in_at), '[]'::jsonb)
                         from public.leader_check_ins as c
                         where c.user_id = auth.uid() and c.school_id = s.id and c.check_in_date = v_today))
             order by s.name), '[]'::jsonb)
    into v_schools
    from (select u.school_id, string_agg(u.name, ', ' order by u.name) as unit_names
          from private.my_check_in_units() as u
          group by u.school_id) as mine
    join public.schools as s on s.id = mine.school_id
    cross join lateral private.attendance_policy(s.organisation_id) as policy;

    select jsonb_build_object('days_at_school', count(*) filter (where d.at_school),
                              'days_to_check', count(*) filter (where not d.at_school))
    into v_month
    from (select bool_or(c.proven) as at_school
          from public.leader_check_ins as c
          where c.user_id = auth.uid() and not c.blocked
            and c.check_in_date between date_trunc('month', v_today)::date and v_today
          group by c.check_in_date) as d;

    return jsonb_build_object('today', v_today, 'schools', v_schools, 'month', v_month);
end;
$$;

-- p_location: {"latitude", "longitude", "accuracy_m", "device_time", "mocked",
--   "device_info"}; latitude and longitude may be missing.
-- Returns {"already", "blocked", "proven", "checked_in_at", "geofence_result",
--   "distance_m", "radius_m"}.
-- * The date and time are the server's; the phone's clock is only kept.
-- * A leader who tapped too early can check in again; once proven, the same
--   answer comes back and nothing is added.
-- * A refused attempt does NOT raise: it is recorded.
create function public.check_in(p_school_id uuid, p_location jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_school public.schools%rowtype;
    v_policy record;
    v_uid uuid := auth.uid();
    v_today date := private.today_ist();
    v_name text := coalesce((select p.display_name from public.profiles as p where p.id = auth.uid()), 'Leader');
    v_units text;
    v_lat numeric;
    v_lon numeric;
    v_accuracy numeric;
    v_mocked boolean;
    v_device_time timestamptz;
    v_radius integer;
    v_distance numeric;
    v_result text;
    v_blocked boolean;
    v_attempts integer;
    v_flagged_before boolean;
    v_row public.leader_check_ins%rowtype;
begin
    select * into v_school from public.schools where id = p_school_id;
    select string_agg(u.name, ', ' order by u.name) into v_units
    from private.my_check_in_units() as u
    where u.school_id = v_school.id;
    if v_units is null then
        raise exception 'You are not a leader at this school.' using errcode = '42501';
    end if;
    select * into v_policy from private.attendance_policy(v_school.organisation_id);

    -- Two taps at once wait for each other.
    perform pg_advisory_xact_lock(hashtextextended(v_uid::text || v_school.id::text, 0));

    select * into v_row from public.leader_check_ins as c
    where c.user_id = v_uid and c.school_id = v_school.id and c.check_in_date = v_today and c.proven;
    if found then
        return jsonb_build_object('already', true, 'blocked', false, 'proven', true,
            'checked_in_at', v_row.checked_in_at, 'geofence_result', v_row.geofence_result,
            'distance_m', v_row.distance_m, 'radius_m', v_row.geofence_radius_m);
    end if;

    select count(*), coalesce(bool_or(c.geofence_result in ('outside', 'no_location') or c.location_mocked), false)
    into v_attempts, v_flagged_before
    from public.leader_check_ins as c
    where c.user_id = v_uid and c.school_id = v_school.id and c.check_in_date = v_today;
    if v_attempts >= 10 then
        raise exception 'You have tried 10 times today. Ask your School Coordinator for help.' using errcode = '22023';
    end if;

    begin
        v_lat := (private.clean(p_location ->> 'latitude'))::numeric;
        v_lon := (private.clean(p_location ->> 'longitude'))::numeric;
        v_accuracy := (private.clean(p_location ->> 'accuracy_m'))::numeric;
        v_mocked := (p_location ->> 'mocked')::boolean;
    exception when others then
        raise exception 'The phone''s location could not be read. Try again.' using errcode = '22023';
    end;
    begin
        v_device_time := (p_location ->> 'device_time')::timestamptz;
    exception when others then
        v_device_time := null;
    end;
    if v_lat is null or v_lon is null then
        v_lat := null;
        v_lon := null;
    elsif not (v_lat between -90 and 90 and v_lon between -180 and 180) then
        raise exception 'The phone''s location could not be read. Try again.' using errcode = '22023';
    end if;
    if not (v_accuracy between 0 and 1000000) then
        v_accuracy := null;
    end if;

    -- The check, on the server.
    v_radius := coalesce(v_school.attendance_radius_m, v_policy.default_radius_m);
    if v_lat is null then
        v_result := 'no_location';
    elsif v_school.latitude is null or v_school.longitude is null then
        v_result := 'no_geofence';
    else
        v_distance := private.distance_m(v_lat, v_lon, v_school.latitude, v_school.longitude);
        v_result := case when v_distance <= v_radius then 'inside' else 'outside' end;
    end if;
    v_blocked := v_result in ('outside', 'no_location') and v_policy.geofence_mode = 'block';

    insert into public.leader_check_ins (
        organisation_id, district_id, school_id, user_id, user_name, unit_names, check_in_date,
        device_time, device_info, latitude, longitude, accuracy_m, location_mocked,
        geofence_latitude, geofence_longitude, geofence_radius_m, distance_m, geofence_result, blocked
    ) values (
        v_school.organisation_id, v_school.district_id, v_school.id, v_uid, v_name, v_units, v_today,
        v_device_time, left(private.clean(p_location ->> 'device_info'), 200), v_lat, v_lon, v_accuracy, v_mocked,
        v_school.latitude, v_school.longitude, v_radius, v_distance, v_result, v_blocked
    )
    returning * into v_row;

    perform private.audit(v_school.organisation_id,
        case when v_blocked then 'attendance.blocked' else 'attendance.checked_in' end,
        'leader_check_in', v_row.id,
        jsonb_build_object('school_id', v_school.id, 'geofence_result', v_result,
                           'distance_m', v_distance, 'radius_m', v_radius, 'location_mocked', v_mocked));

    -- Tell those who look after the school, once a day per leader.
    if (v_result in ('outside', 'no_location') or v_mocked is true) and not v_flagged_before then
        insert into public.notifications (organisation_id, user_id, kind, title, body, link, entity_type, entity_id)
        select v_school.organisation_id, recipient, 'attendance_exception',
               left(case when v_blocked then 'Check-in refused: ' else 'Check-in to look at: ' end || v_name, 120),
               left(v_school.name || ', ' || to_char(v_today, 'DD Mon YYYY') || '. '
                    || case
                           when v_result = 'no_location' then 'No location was sent'
                           when v_result = 'outside' then 'About ' || round(v_distance)::text
                                || ' m from the school (limit ' || v_radius::text || ' m)'
                           else 'The phone reported a test (mocked) location'
                       end
                    || case when v_mocked and v_result = 'outside'
                            then ', and the phone reported a test (mocked) location' else '' end
                    || case when v_blocked then '. It was not accepted.' else '. It was accepted and marked.' end, 500),
               '/attendance?tab=check-ins', 'leader_check_in', v_row.id
        from private.users_with_permission_over('attendance.review', v_school.organisation_id,
                                                v_school.district_id, v_school.id, null) as recipient
        where recipient is distinct from v_uid;
    end if;

    return jsonb_build_object('already', false, 'blocked', v_blocked, 'proven', v_row.proven,
        'checked_in_at', v_row.checked_in_at, 'geofence_result', v_result,
        'distance_m', v_distance, 'radius_m', v_radius);
end;
$$;

-- ---------------------------------------------------------------------------
-- 6. Leaders' attendance for officials
-- ---------------------------------------------------------------------------

-- One line per leader: everyone who should check in at the caller's schools
-- (expected), and anyone who did in these dates. A day counts once: at
-- school if any check-in that day proves it, otherwise "to check". Refused
-- attempts are not counted. A leader who calls it gets their own line only.
create function public.leader_attendance(p_from date, p_to date)
returns table (
    user_id uuid,
    full_name text,
    unit_names text,
    school_names text,
    expected boolean,
    days_at_school integer,
    days_to_check integer,
    last_check_in_at timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
    v_schools uuid[];
begin
    if not private.has_any_permission('attendance.read') then
        raise exception 'Not allowed to see attendance' using errcode = '42501';
    end if;
    if p_from is null or p_to is null or p_from > p_to then
        raise exception 'Choose a start date on or before the end date.' using errcode = '22023';
    end if;
    v_schools := array(select private.schools_with_permission('attendance.read'));

    return query
    with assigned as (
        select a.user_id, coalesce(p.display_name, 'Leader') as full_name,
               string_agg(distinct u.name, ', ' order by u.name) as unit_names,
               string_agg(distinct s.name, ', ' order by s.name) as school_names
        from public.user_assignments as a
        join public.role_permissions as rp on rp.role_id = a.role_id
        join public.permissions as pm on pm.id = rp.permission_id and pm.code = 'attendance.check_in'
        join public.schools as s on s.id = a.school_id
        left join public.units as u on u.id = a.unit_id
        left join public.profiles as p on p.id = a.user_id
        join auth.users as au on au.id = a.user_id and au.deleted_at is null
             and (au.banned_until is null or au.banned_until <= now())
        where a.school_id = any (v_schools) or a.user_id = auth.uid()
        group by a.user_id, p.display_name
    ),
    seen as (
        -- A deleted account keeps only the name saved with the check-in.
        select coalesce(c.user_id::text, 'name:' || c.user_name) as who, c.*, s.name as school_name
        from public.leader_check_ins as c
        join public.schools as s on s.id = c.school_id
        where c.check_in_date between p_from and p_to and not c.blocked
          and (c.school_id = any (v_schools) or c.user_id = auth.uid())
    ),
    totals as (
        select d.who, count(*) filter (where d.at_school)::integer as at_school,
               count(*) filter (where not d.at_school)::integer as to_check, max(d.latest) as latest
        from (select n.who, n.check_in_date, bool_or(n.proven) as at_school, max(n.checked_in_at) as latest
              from seen as n group by n.who, n.check_in_date) as d
        group by d.who
    ),
    people as (
        select n.who, (array_agg(n.user_id))[1] as user_id,
               (array_agg(n.user_name order by n.checked_in_at desc))[1] as full_name,
               (array_agg(n.unit_names order by n.checked_in_at desc))[1] as unit_names,
               string_agg(distinct n.school_name, ', ' order by n.school_name) as school_names
        from seen as n group by n.who
    )
    select coalesce(x.user_id, n.user_id), coalesce(x.full_name, n.full_name),
           coalesce(x.unit_names, n.unit_names, ''), coalesce(x.school_names, n.school_names),
           x.user_id is not null, coalesce(t.at_school, 0), coalesce(t.to_check, 0), t.latest
    from assigned as x
    full join people as n on n.who = x.user_id::text
    left join totals as t on t.who = coalesce(x.user_id::text, n.who)
    order by 4, 2;
end;
$$;

-- ---------------------------------------------------------------------------
-- 7. The same functions as before, without student attendance
-- ---------------------------------------------------------------------------

create or replace function private.audit_entity_label(p_entity_type text, p_entity_id uuid, p_details jsonb)
returns text
language sql
stable
security definer
set search_path = ''
as $$
    select case p_entity_type
        when 'member' then
            (select m.full_name || ' (' || m.member_code || ')' from public.members as m where m.id = p_entity_id)
        when 'school' then (select s.name from public.schools as s where s.id = p_entity_id)
        when 'district' then (select d.name from public.districts as d where d.id = p_entity_id)
        when 'unit' then (select u.name from public.units as u where u.id = p_entity_id)
        when 'organisation' then (select o.name from public.organisations as o where o.id = p_entity_id)
        when 'leader_check_in' then
            (select c.user_name || ', ' || s.name || ', ' || to_char(c.check_in_date, 'FMDD Mon YYYY')
             from public.leader_check_ins as c join public.schools as s on s.id = c.school_id
             where c.id = p_entity_id)
        when 'member_requirement_progress' then
            (select m.full_name || ': ' || q.title
             from public.member_requirement_progress as p
             join public.members as m on m.id = p.member_id
             join public.training_requirements as q on q.id = p.requirement_id
             where p.id = p_entity_id)
        when 'member_badge' then
            (select m.full_name || ': ' || b.name || ' badge'
             from public.member_badges as mb
             join public.members as m on m.id = mb.member_id
             join public.badges as b on b.id = mb.badge_id
             where mb.id = p_entity_id)
        when 'training_level' then (select l.name from public.training_levels as l where l.id = p_entity_id)
        when 'training_requirement' then (select q.title from public.training_requirements as q where q.id = p_entity_id)
        when 'badge' then (select b.name || ' badge' from public.badges as b where b.id = p_entity_id)
        when 'certificate' then
            (select coalesce(c.certificate_number, 'Unissued') || ': ' || m.full_name || ', ' || l.name
             from public.certificates as c
             join public.members as m on m.id = c.member_id
             join public.training_levels as l on l.id = c.level_id
             where c.id = p_entity_id)
        when 'certificate_template' then
            (select l.name || ' template'
             from public.certificate_templates as t join public.training_levels as l on l.id = t.level_id
             where t.id = p_entity_id)
        when 'auth_user' then (select p.display_name from public.profiles as p where p.id = p_entity_id)
        when 'document' then private.document_label(p_entity_id)
        when 'user_assignment' then
            (select p.display_name || ' as ' || coalesce(r.name, p_details ->> 'role_code')
             from public.profiles as p
             left join public.roles as r on r.code = p_details ->> 'role_code'
             where p.id = (p_details ->> 'user_id')::uuid)
        when 'event' then (select e.event_code || ': ' || e.title from public.events as e where e.id = p_entity_id)
    end;
$$;

create or replace function public.member_history(p_member_id uuid)
returns table (occurred_on date, kind text, title text, detail text)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
    v_member public.members;
begin
    select * into v_member from public.members where id = p_member_id;
    if not found or not private.can_see_member(p_member_id, 'members.read') then
        raise exception 'Not allowed' using errcode = '42501';
    end if;

    return query
    with entries as (
        -- Membership
        select v_member.joined_on as occurred_on, 'membership'::text as kind,
               'Joined HSGA'::text as title,
               concat_ws(' · ', v_member.member_code,
                   private.unit_place(coalesce(
                       (select (e.details -> 'old' ->> 'unit_id')::uuid
                        from public.audit_events as e
                        where e.entity_type = 'member' and e.entity_id = p_member_id
                          and e.action = 'member.transferred'
                        order by e.occurred_at limit 1),
                       v_member.unit_id))) as detail
        where v_member.joined_on is not null

        union all
        select (e.occurred_at at time zone 'Asia/Kolkata')::date, 'membership',
               'Transferred',
               concat_ws(' → ',
                   coalesce(private.unit_place((e.details -> 'old' ->> 'unit_id')::uuid), 'a unit since removed'),
                   coalesce(private.unit_place((e.details -> 'new' ->> 'unit_id')::uuid), 'a unit since removed'))
        from public.audit_events as e
        where e.entity_type = 'member' and e.entity_id = p_member_id and e.action = 'member.transferred'

        union all
        select (e.occurred_at at time zone 'Asia/Kolkata')::date, 'membership',
               case when e.details -> 'new' ->> 'status' = 'inactive' then 'Marked inactive' else 'Marked active again' end,
               null
        from public.audit_events as e
        where e.entity_type = 'member' and e.entity_id = p_member_id
          and e.action in ('member.updated', 'member.transferred')
          and e.details -> 'new' ? 'status'

        -- Training, one line per level with approved requirements
        union all
        select max(p.completed_on), 'training',
               l.name,
               count(*) || ' of ' || (select count(*) from public.training_requirements as tr2
                                      where tr2.level_id = l.id and tr2.active)
               || ' requirements approved'
        from public.member_requirement_progress as p
        join public.training_requirements as tr on tr.id = p.requirement_id
        join public.training_levels as l on l.id = tr.level_id
        where p.member_id = p_member_id and p.status = 'approved'
          and private.can_see_member(p_member_id, 'training.read')
        group by l.id, l.name

        union all
        select mb.issued_on, 'badge', 'Badge: ' || b.name, mb.badge_number
        from public.member_badges as mb
        join public.badges as b on b.id = mb.badge_id
        where mb.member_id = p_member_id and mb.status = 'issued'
          and private.can_see_member(p_member_id, 'training.read')

        -- Camps and events the member is registered for (withdrawn ones are left out)
        union all
        select ev.starts_on, 'event',
               case ev.kind
                   when 'camp' then 'Camp'
                   when 'training_camp' then 'Training camp'
                   when 'rally' then 'Rally'
                   when 'jamboree' then 'Jamboree'
                   when 'hike' then 'Hike'
                   when 'competition' then 'Competition'
                   when 'service' then 'Service project'
                   else 'Event'
               end || ': ' || ev.title,
               concat_ws(' · ', ev.event_code,
                   case
                       when ev.status = 'cancelled' then 'Cancelled'
                       when marks.marked > 0 then marks.present || ' of ' || marks.marked || ' days present'
                   end)
        from public.event_registrations as er
        join public.events as ev on ev.id = er.event_id
        cross join lateral (
            select count(*) filter (where a.status = 'present') as present, count(*) as marked
            from public.event_attendance as a
            where a.event_id = ev.id and a.member_id = p_member_id
        ) as marks
        where er.member_id = p_member_id and er.status = 'registered'
          and ev.status in ('approved', 'completed', 'cancelled')
          and private.can_see_member(p_member_id, 'events.read')

        union all
        select c.issued_on, 'certificate', 'Certificate: ' || l.name, c.certificate_number
        from public.certificates as c
        join public.training_levels as l on l.id = c.level_id
        where c.member_id = p_member_id and c.certificate_number is not null
          and private.can_see_member(p_member_id, 'certificates.read')

        union all
        select (c.revoked_at at time zone 'Asia/Kolkata')::date, 'certificate',
               'Certificate revoked: ' || l.name, c.certificate_number
        from public.certificates as c
        join public.training_levels as l on l.id = c.level_id
        where c.member_id = p_member_id and c.status = 'revoked'
          and private.can_see_member(p_member_id, 'certificates.read')

        -- Documents: the type only, never a restricted title
        union all
        select (d.created_at at time zone 'Asia/Kolkata')::date, 'document',
               'Document added: ' || t.name,
               case when d.status = 'archived' then 'Since archived' end
        from public.documents as d
        join public.document_types as t on t.code = d.type_code
        where d.owner_type = 'member' and d.member_id = p_member_id and d.status <> 'pending'
          and private.can_see_member(p_member_id, 'documents.read')
    )
    select en.occurred_on, en.kind, en.title, en.detail
    from entries as en
    where en.occurred_on is not null
    -- On the same day, joining is listed as the oldest entry.
    order by en.occurred_on desc, (en.title = 'Joined HSGA'), en.kind, en.title;
end;
$$;

create function public.report_member_register()
returns table (
    member_id uuid,
    member_code text,
    full_name text,
    gender text,
    class_name text,
    section text,
    status text,
    joined_on date,
    valid_until date,
    district_id uuid,
    district_name text,
    school_id uuid,
    school_name text,
    unit_id uuid,
    unit_name text,
    wing text,
    levels_completed integer,
    highest_level text,
    badges_issued integer,
    certificates_issued integer
)
language sql
stable
security invoker
set search_path = ''
as $$
    with mandatory as (
        select q.id, q.level_id, q.requires_approval, l.organisation_id, l.name as level_name, l.sequence
        from public.training_requirements as q
        join public.training_levels as l on l.id = q.level_id
        where q.active and q.mandatory and l.active
    ),
    member_levels as (
        select m.id as member_id, r.level_id, r.level_name, r.sequence,
               bool_and(coalesce(
                   p.status = 'approved' or (not r.requires_approval and p.status = 'verified'),
                   false)) as complete
        from public.members as m
        join mandatory as r on r.organisation_id = m.organisation_id
        left join public.member_requirement_progress as p
               on p.member_id = m.id and p.requirement_id = r.id
        group by m.id, r.level_id, r.level_name, r.sequence
    ),
    training as (
        select ml.member_id,
               count(*) filter (where ml.complete)::integer as levels_completed,
               (array_agg(ml.level_name order by ml.sequence desc) filter (where ml.complete))[1] as highest_level
        from member_levels as ml
        group by ml.member_id
    )
    select m.id, m.member_code, m.full_name, m.gender, m.class_name, m.section, m.status,
           m.joined_on, m.valid_until,
           d.id, d.name, s.id, s.name, u.id, u.name, u.wing,
           coalesce(t.levels_completed, 0), t.highest_level,
           (select count(*)::integer from public.member_badges as b
            where b.member_id = m.id and b.status = 'issued'),
           (select count(*)::integer from public.certificates as c
            where c.member_id = m.id and c.status = 'issued')
    from public.members as m
    join public.districts as d on d.id = m.district_id
    join public.schools as s on s.id = m.school_id
    join public.units as u on u.id = m.unit_id
    left join training as t on t.member_id = m.id
    order by d.name, s.name, u.name, m.full_name, m.member_code;
$$;

create function public.report_summary(p_group text)
 RETURNS TABLE(group_id uuid, group_name text, district_name text, school_name text, schools_approved integer, schools_pending integer, units integer, members_active integer, scouts integer, guides integer, members_with_level integer, badges_issued integer, certificates_issued integer)
 LANGUAGE plpgsql
 STABLE
 SET search_path TO ''
AS $function$
begin
    if p_group is null or p_group not in ('district', 'school', 'unit') then
        raise exception 'Group by district, school or unit.' using errcode = '22023';
    end if;

    return query
    with groups as (
        select d.id as gid, d.name as gname, null::text as dname, null::text as sname, d.name as sort1, ''::text as sort2
        from public.districts as d where p_group = 'district'
        union all
        select s.id, s.name, d.name, null::text, d.name, s.name
        from public.schools as s join public.districts as d on d.id = s.district_id where p_group = 'school'
        union all
        select u.id, u.name, d.name, s.name, d.name, s.name || ' / ' || u.name
        from public.units as u
        join public.schools as s on s.id = u.school_id
        join public.districts as d on d.id = u.district_id
        where p_group = 'unit'
    ),
    register as (
        select * from public.report_member_register()
    )
    select g.gid, g.gname, g.dname, g.sname,
           case when p_group = 'unit' then null else
               (select count(*)::integer from public.schools as s
                where s.status = 'approved' and (s.district_id = g.gid or s.id = g.gid)) end,
           case when p_group = 'unit' then null else
               (select count(*)::integer from public.schools as s
                where s.status = 'pending' and (s.district_id = g.gid or s.id = g.gid)) end,
           (select count(*)::integer from public.units as u
            where u.district_id = g.gid or u.school_id = g.gid or u.id = g.gid),
           count(*) filter (where m.status = 'active')::integer,
           count(*) filter (where m.status = 'active' and m.wing = 'scouts')::integer,
           count(*) filter (where m.status = 'active' and m.wing = 'guides')::integer,
           count(*) filter (where m.status = 'active' and m.levels_completed > 0)::integer,
           coalesce(sum(m.badges_issued), 0)::integer,
           coalesce(sum(m.certificates_issued), 0)::integer
    from groups as g
    left join register as m
           on (p_group = 'district' and m.district_id = g.gid)
           or (p_group = 'school' and m.school_id = g.gid)
           or (p_group = 'unit' and m.unit_id = g.gid)
    group by g.gid, g.gname, g.dname, g.sname, g.sort1, g.sort2
    order by g.sort1, g.sort2;
end;
$function$;

create or replace function public.log_report_export(p_report text, p_filters jsonb, p_rows integer)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
    v_org uuid;
begin
    if not private.is_active_user() then
        raise exception 'not allowed' using errcode = '42501';
    end if;
    if p_report is null or p_report not in (
        'summary', 'members', 'leader_attendance', 'badges', 'certificates', 'camps'
    ) then
        raise exception 'Unknown report.' using errcode = '22023';
    end if;
    if p_rows is null or p_rows < 0 or p_rows > 100000 then
        raise exception 'Invalid row count.' using errcode = '22023';
    end if;
    if p_filters is not null and jsonb_typeof(p_filters) <> 'object' then
        raise exception 'Invalid filters.' using errcode = '22023';
    end if;

    for v_org in
        select distinct a.organisation_id from public.user_assignments as a where a.user_id = auth.uid()
    loop
        perform private.audit(v_org, 'report.exported', 'report', null,
            jsonb_build_object('report', p_report, 'rows', p_rows,
                               'filters', coalesce(p_filters, '{}'::jsonb)));
    end loop;
end;
$$;

create function public.dashboard_metrics(p_unit_id uuid default null)
returns table (
    members_active integer,
    scouts integer,
    guides integer,
    leaders integer,
    leaders_at_school_today integer,
    leaders_without_check_in_7_days integer,
    leader_days_to_check_this_month integer,
    training_waiting integer,
    training_rework integer,
    badges_waiting integer,
    documents_expiring integer,
    documents_expired integer
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
    v_today date := (now() at time zone 'Asia/Kolkata')::date;
    v_month_start date := date_trunc('month', (now() at time zone 'Asia/Kolkata'))::date;
    v_leaders integer;
    v_today_count integer;
    v_missing integer;
    v_to_check integer;
begin
    if not private.is_active_user() then
        raise exception 'Not allowed' using errcode = '42501';
    end if;

    -- Leaders' attendance: for whole schools, so not for one unit, and not
    -- for a leader, who sees only their own.
    if p_unit_id is null and exists (select private.schools_with_permission('attendance.read')) then
        select count(*), count(*) filter (where l.last_check_in_at is null)
        into v_leaders, v_missing
        from public.leader_attendance(v_today - 6, v_today) as l where l.expected;
        select count(*) filter (where l.days_at_school > 0) into v_today_count
        from public.leader_attendance(v_today, v_today) as l where l.expected;
        select coalesce(sum(l.days_to_check), 0) into v_to_check
        from public.leader_attendance(v_month_start, v_today) as l;
    end if;

    return query
    with my_members as (
        -- Active members the caller may read, with their unit's section.
        select m.id, m.organisation_id, m.district_id, m.school_id, m.unit_id, u.wing
        from public.members as m
        join public.units as u on u.id = m.unit_id
        where m.status = 'active'
          and (p_unit_id is null or m.unit_id = p_unit_id)
          and m.unit_id in (select private.units_with_permission('members.read'))
    ),
    member_counts as (
        select count(*)::integer as active,
               count(*) filter (where wing = 'scouts')::integer as scouts,
               count(*) filter (where wing = 'guides')::integer as guides
        from my_members
    ),
    training as (
        select
            (select count(*) from public.member_requirement_progress as p
             join public.members as m on m.id = p.member_id
             where p.status in ('submitted', 'verified') and m.status = 'active'
               and (p_unit_id is null or m.unit_id = p_unit_id)
               and m.unit_id in (select private.units_with_permission('training.read'))
            )::integer as waiting,
            (select count(*) from public.member_requirement_progress as p
             join public.members as m on m.id = p.member_id
             where p.status = 'rework' and m.status = 'active'
               and (p_unit_id is null or m.unit_id = p_unit_id)
               and m.unit_id in (select private.units_with_permission('training.read'))
            )::integer as rework,
            (select count(*) from public.member_badges as b
             join public.members as m on m.id = b.member_id
             where b.status in ('submitted', 'verified') and m.status = 'active'
               and (p_unit_id is null or m.unit_id = p_unit_id)
               and m.unit_id in (select private.units_with_permission('training.read'))
            )::integer as badges
    ),
    docs as (
        select
            count(*) filter (where d.expiry_date >= v_today)::integer as expiring,
            count(*) filter (where d.expiry_date < v_today)::integer as expired
        from public.documents as d
        left join public.members as m on m.id = d.member_id
        where d.status = 'active'
          and d.expiry_date is not null
          and d.expiry_date <= v_today + 30
          and (p_unit_id is null or m.unit_id = p_unit_id
               or (d.owner_type = 'leader' and d.leader_user_id = auth.uid()))
          and case d.owner_type
                  when 'member' then m.unit_id in (select private.units_with_permission('documents.read'))
                  when 'school' then d.school_id in (select private.schools_with_permission('documents.read'))
                  else private.can_on_document_owner('documents.read', d.owner_type,
                                                     coalesce(d.school_id, d.member_id, d.leader_user_id))
              end
    )
    select
        case when private.has_any_permission('members.read') then mc.active end,
        case when private.has_any_permission('members.read') then mc.scouts end,
        case when private.has_any_permission('members.read') then mc.guides end,
        v_leaders, v_today_count, v_missing, v_to_check,
        case when private.has_any_permission('training.read') then t.waiting end,
        case when private.has_any_permission('training.read') then t.rework end,
        case when private.has_any_permission('training.read') then t.badges end,
        case when private.has_any_permission('documents.read') then dc.expiring end,
        case when private.has_any_permission('documents.read') then dc.expired end
    from member_counts as mc, training as t, docs as dc;
end;
$$;

-- ---------------------------------------------------------------------------
-- 8. Grants
-- ---------------------------------------------------------------------------

revoke all on function public.update_attendance_settings(uuid, text, integer) from public, anon;
revoke all on function public.check_in_context() from public, anon;
revoke all on function public.check_in(uuid, jsonb) from public, anon;
revoke all on function public.leader_attendance(date, date) from public, anon;
revoke all on function public.report_member_register() from public, anon;
revoke all on function public.report_summary(text) from public, anon;
revoke all on function public.dashboard_metrics(uuid) from public, anon;

grant execute on function public.update_attendance_settings(uuid, text, integer) to authenticated;
grant execute on function public.check_in_context() to authenticated;
grant execute on function public.check_in(uuid, jsonb) to authenticated;
grant execute on function public.leader_attendance(date, date) to authenticated;
grant execute on function public.report_member_register() to authenticated;
grant execute on function public.report_summary(text) to authenticated;
grant execute on function public.dashboard_metrics(uuid) to authenticated;
