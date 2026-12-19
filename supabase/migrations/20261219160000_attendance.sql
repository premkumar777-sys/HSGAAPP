-- Attendance with location evidence and geofence (PRD §11).
--
-- * A leader takes the roll for their unit on their phone. The phone's
--   location is captured ONCE, at submission (never in the background).
-- * The server compares it with the school's approved location and radius,
--   computes the distance itself and stores it with the session.
-- * Organisation setting geofence_mode: 'warn' (submit, flagged) or 'block'
--   (refuse). Every out-of-geofence or no-location attempt is recorded in
--   attendance_exceptions, including blocked ones.
-- * One record per member per session; one session per unit, date and
--   title. Changes after submission only through correct_attendance, with
--   a reason, by someone other than the submitter, audited.
-- * Attendance % = present ÷ (present + absent); 'leave' is not counted.
--
-- Open questions for HSGA (docs/data-model.md): warn or block, default
-- radius, how late an offline submission may arrive, whether leave counts,
-- whether members check in themselves, and mocked-location handling.

-- ---------------------------------------------------------------------------
-- 1. Settings
-- ---------------------------------------------------------------------------

create table public.attendance_settings (
    organisation_id uuid primary key references public.organisations (id) on delete cascade,
    geofence_mode text not null default 'warn',
    default_radius_m integer not null default 100,
    late_submission_days integer not null default 2,
    updated_at timestamptz not null default now(),
    updated_by uuid references auth.users (id) on delete set null,
    constraint attendance_settings_mode_valid check (geofence_mode in ('warn', 'block')),
    constraint attendance_settings_radius_valid check (default_radius_m between 10 and 2000),
    constraint attendance_settings_late_days_valid check (late_submission_days between 0 and 7)
);

comment on table public.attendance_settings is
    'Per-organisation attendance policy. No row = defaults (warn, 100 m, 2 days).';

-- ---------------------------------------------------------------------------
-- 2. Sessions, records, exceptions
-- ---------------------------------------------------------------------------

create table public.attendance_sessions (
    id uuid primary key default gen_random_uuid(),
    organisation_id uuid not null,
    district_id uuid not null,
    school_id uuid not null,
    unit_id uuid not null,
    session_date date not null,
    title text not null,
    submitted_by uuid references auth.users (id) on delete set null,
    -- Snapshot of the submitter's name: other users' profiles are not readable.
    submitted_by_name text,
    submitted_at timestamptz not null default now(),
    device_time timestamptz,
    device_info text,
    latitude numeric(9, 6),
    longitude numeric(9, 6),
    accuracy_m numeric(8, 1),
    location_mocked boolean,
    -- Geofence as it was when the roll was taken.
    geofence_latitude numeric(9, 6),
    geofence_longitude numeric(9, 6),
    geofence_radius_m integer,
    distance_m numeric(10, 1),
    geofence_result text not null,
    constraint attendance_sessions_unit_in_school
        foreign key (organisation_id, district_id, school_id, unit_id)
        references public.units (organisation_id, district_id, school_id, id)
        on delete restrict,
    constraint attendance_sessions_title_valid check (length(btrim(title)) between 2 and 60),
    constraint attendance_sessions_result_valid
        check (geofence_result in ('inside', 'outside', 'no_location', 'no_geofence')),
    constraint attendance_sessions_latitude_range check (latitude is null or latitude between -90 and 90),
    constraint attendance_sessions_longitude_range check (longitude is null or longitude between -180 and 180),
    constraint attendance_sessions_location_pair check ((latitude is null) = (longitude is null)),
    constraint attendance_sessions_device_info_length check (device_info is null or length(device_info) <= 200)
);

create unique index attendance_sessions_unit_date_title_unique
    on public.attendance_sessions (unit_id, session_date, lower(title));
create index attendance_sessions_school_date_idx on public.attendance_sessions (school_id, session_date);
create index attendance_sessions_district_date_idx on public.attendance_sessions (district_id, session_date);

create table public.attendance_records (
    id uuid primary key default gen_random_uuid(),
    session_id uuid not null references public.attendance_sessions (id) on delete restrict,
    member_id uuid not null references public.members (id) on delete restrict,
    status text not null,
    corrected_at timestamptz,
    corrected_by uuid references auth.users (id) on delete set null,
    correction_reason text,
    constraint attendance_records_status_valid check (status in ('present', 'absent', 'leave')),
    constraint attendance_records_one_per_member unique (session_id, member_id),
    constraint attendance_records_correction_complete
        check ((corrected_at is null) = (correction_reason is null)),
    constraint attendance_records_reason_length
        check (correction_reason is null or char_length(correction_reason) between 5 and 200)
);

create index attendance_records_member_idx on public.attendance_records (member_id);

create table public.attendance_exceptions (
    id uuid primary key default gen_random_uuid(),
    organisation_id uuid not null,
    district_id uuid not null,
    school_id uuid not null,
    unit_id uuid not null,
    session_id uuid references public.attendance_sessions (id) on delete restrict,
    attempted_by uuid references auth.users (id) on delete set null,
    attempted_by_name text,
    attempted_at timestamptz not null default now(),
    session_date date not null,
    reason text not null,
    blocked boolean not null,
    latitude numeric(9, 6),
    longitude numeric(9, 6),
    accuracy_m numeric(8, 1),
    location_mocked boolean,
    distance_m numeric(10, 1),
    geofence_radius_m integer,
    constraint attendance_exceptions_unit_in_school
        foreign key (organisation_id, district_id, school_id, unit_id)
        references public.units (organisation_id, district_id, school_id, id)
        on delete restrict,
    constraint attendance_exceptions_reason_valid check (reason in ('outside_geofence', 'no_location'))
);

create index attendance_exceptions_unit_idx on public.attendance_exceptions (unit_id, attempted_at);

-- ---------------------------------------------------------------------------
-- 3. Permissions
-- ---------------------------------------------------------------------------

insert into public.permissions (code, description) values
    ('attendance.read', 'View attendance sessions, records and percentages in scope'),
    ('attendance.take', 'Take the roll for a unit with location evidence'),
    ('attendance.correct', 'Correct submitted attendance with a reason (not your own submission)'),
    ('attendance.configure', 'Change the attendance geofence policy');

insert into public.role_permissions (role_id, permission_id)
select role.id, permission.id
from public.roles as role
join public.permissions as permission on (
       (permission.code = 'attendance.read'
        and role.code in ('super_admin', 'state_official', 'district_official',
                          'school_coordinator', 'scout_master', 'guide_captain'))
    or (permission.code = 'attendance.take'
        and role.code in ('super_admin', 'school_coordinator', 'scout_master', 'guide_captain'))
    or (permission.code = 'attendance.correct'
        and role.code in ('super_admin', 'district_official', 'school_coordinator'))
    or (permission.code = 'attendance.configure' and role.code = 'super_admin')
)
on conflict do nothing;

-- ---------------------------------------------------------------------------
-- 4. Row-level security: reads only; all writes through functions
-- ---------------------------------------------------------------------------

alter table public.attendance_settings enable row level security;
alter table public.attendance_sessions enable row level security;
alter table public.attendance_records enable row level security;
alter table public.attendance_exceptions enable row level security;

revoke all on public.attendance_settings, public.attendance_sessions,
    public.attendance_records, public.attendance_exceptions from anon, authenticated;
grant select on public.attendance_settings, public.attendance_sessions,
    public.attendance_records, public.attendance_exceptions to authenticated;

create policy attendance_settings_select_in_organisation
    on public.attendance_settings for select to authenticated
    using (private.has_permission('attendance.read', organisation_id));

create policy attendance_sessions_select_in_scope
    on public.attendance_sessions for select to authenticated
    using (private.has_permission_over(
        'attendance.read', organisation_id, district_id, school_id, unit_id));

create policy attendance_records_select_with_session
    on public.attendance_records for select to authenticated
    using (exists (
        select 1 from public.attendance_sessions as s where s.id = session_id));

create policy attendance_exceptions_select_for_correctors_or_self
    on public.attendance_exceptions for select to authenticated
    using (
        attempted_by = (select auth.uid())
        or private.has_permission_over(
            'attendance.correct', organisation_id, district_id, school_id, unit_id)
    );

-- ---------------------------------------------------------------------------
-- 5. Helpers
-- ---------------------------------------------------------------------------

/** Great-circle distance in metres (haversine; no PostGIS needed). */
create function private.distance_m(lat1 numeric, lon1 numeric, lat2 numeric, lon2 numeric)
returns numeric
language sql
immutable
set search_path = ''
as $$
    select round((2 * 6371000 * asin(sqrt(
        power(sin(radians((lat2 - lat1)::double precision) / 2), 2)
        + cos(radians(lat1::double precision)) * cos(radians(lat2::double precision))
          * power(sin(radians((lon2 - lon1)::double precision) / 2), 2)
    )))::numeric, 1);
$$;

revoke all on function private.distance_m(numeric, numeric, numeric, numeric) from public, anon, authenticated;

/** Settings for an organisation, with defaults when no row exists. */
create function private.attendance_policy(p_organisation_id uuid)
returns table (geofence_mode text, default_radius_m integer, late_submission_days integer)
language sql
stable
security definer
set search_path = ''
as $$
    select coalesce(s.geofence_mode, 'warn'),
           coalesce(s.default_radius_m, 100),
           coalesce(s.late_submission_days, 2)
    from (select 1) as one
    left join public.attendance_settings as s on s.organisation_id = p_organisation_id;
$$;

revoke all on function private.attendance_policy(uuid) from public, anon, authenticated;

/** Today in India Standard Time. */
create function private.today_ist()
returns date
language sql
stable
set search_path = ''
as $$
    select (now() at time zone 'Asia/Kolkata')::date;
$$;

revoke all on function private.today_ist() from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 6. What the phone needs before taking the roll
-- ---------------------------------------------------------------------------

create function public.attendance_context(p_unit_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
    v_unit public.units%rowtype;
    v_school public.schools%rowtype;
    v_policy record;
    v_today date := private.today_ist();
    v_sessions jsonb;
begin
    select * into v_unit from public.units where id = p_unit_id;
    if v_unit.id is null
       or not private.has_permission_over(
           'attendance.take', v_unit.organisation_id, v_unit.district_id, v_unit.school_id, v_unit.id) then
        raise exception 'Not allowed to take attendance for this unit' using errcode = '42501';
    end if;
    select * into v_school from public.schools where id = v_unit.school_id;
    select * into v_policy from private.attendance_policy(v_unit.organisation_id);

    select coalesce(jsonb_agg(jsonb_build_object(
               'id', s.id, 'title', s.title, 'submitted_at', s.submitted_at,
               'geofence_result', s.geofence_result, 'distance_m', s.distance_m,
               'present', (select count(*) from public.attendance_records r where r.session_id = s.id and r.status = 'present'),
               'absent', (select count(*) from public.attendance_records r where r.session_id = s.id and r.status = 'absent'),
               'leave', (select count(*) from public.attendance_records r where r.session_id = s.id and r.status = 'leave'))
             order by s.submitted_at), '[]'::jsonb)
    into v_sessions
    from public.attendance_sessions as s
    where s.unit_id = v_unit.id and s.session_date = v_today;

    return jsonb_build_object(
        'unit_id', v_unit.id,
        'unit_name', v_unit.name,
        'school_name', v_school.name,
        'today', v_today,
        'geofence_latitude', v_school.latitude,
        'geofence_longitude', v_school.longitude,
        'geofence_radius_m', coalesce(v_school.attendance_radius_m, v_policy.default_radius_m),
        'geofence_mode', v_policy.geofence_mode,
        'late_submission_days', v_policy.late_submission_days,
        'today_sessions', v_sessions
    );
end;
$$;

-- ---------------------------------------------------------------------------
-- 7. Submit the roll
-- ---------------------------------------------------------------------------
-- p_records: [{"member_id": uuid, "status": "present"|"absent"|"leave"}, ...]
--   covering exactly the unit's active members.
-- p_location: {"latitude", "longitude", "accuracy_m", "device_time",
--   "mocked", "device_info"}; latitude/longitude may be missing.
-- Returns {"blocked", "session_id", "geofence_result", "distance_m",
--   "radius_m", "present", "absent", "leave"}.
-- A blocked attempt does NOT raise: it commits the exception record.

create function public.submit_attendance(
    p_unit_id uuid,
    p_session_date date,
    p_title text,
    p_records jsonb,
    p_location jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_unit public.units%rowtype;
    v_school public.schools%rowtype;
    v_policy record;
    v_today date := private.today_ist();
    v_title text := coalesce(private.clean(p_title), 'Unit meeting');
    v_actor_name text := (select p.display_name from public.profiles as p where p.id = auth.uid());
    v_lat numeric;
    v_lon numeric;
    v_accuracy numeric;
    v_mocked boolean;
    v_device_time timestamptz;
    v_device_info text := left(private.clean(p_location ->> 'device_info'), 200);
    v_radius integer;
    v_distance numeric;
    v_result text;
    v_session_id uuid;
    v_payload_count integer;
    v_counts jsonb;
begin
    select * into v_unit from public.units where id = p_unit_id;
    if v_unit.id is null
       or not private.has_permission_over(
           'attendance.take', v_unit.organisation_id, v_unit.district_id, v_unit.school_id, v_unit.id) then
        raise exception 'Not allowed to take attendance for this unit' using errcode = '42501';
    end if;
    select * into v_school from public.schools where id = v_unit.school_id;
    select * into v_policy from private.attendance_policy(v_unit.organisation_id);

    if p_session_date is null or p_session_date > v_today
       or p_session_date < v_today - v_policy.late_submission_days then
        raise exception 'Attendance can be submitted for today or up to % day(s) late',
            v_policy.late_submission_days using errcode = '22023';
    end if;

    -- The roll: valid statuses, no repeats, exactly the unit's active members.
    if jsonb_typeof(p_records) is distinct from 'array' or jsonb_array_length(p_records) = 0 then
        raise exception 'Mark at least one member' using errcode = '22023';
    end if;
    if exists (select 1 from jsonb_array_elements(p_records) as r
               where r ->> 'status' is null or r ->> 'status' not in ('present', 'absent', 'leave')) then
        raise exception 'Each member must be marked present, absent or leave' using errcode = '22023';
    end if;
    select count(*) into v_payload_count from jsonb_array_elements(p_records);
    if v_payload_count <> (select count(distinct r ->> 'member_id') from jsonb_array_elements(p_records) as r) then
        raise exception 'A member is listed twice' using errcode = '22023';
    end if;
    if exists (
        (select (r ->> 'member_id')::uuid from jsonb_array_elements(p_records) as r)
        except
        (select id from public.members where unit_id = v_unit.id and status = 'active')
    ) or exists (
        (select id from public.members where unit_id = v_unit.id and status = 'active')
        except
        (select (r ->> 'member_id')::uuid from jsonb_array_elements(p_records) as r)
    ) then
        raise exception 'The member list has changed. Refresh and mark the roll again' using errcode = '22023';
    end if;

    -- Location evidence.
    v_lat := (private.clean(p_location ->> 'latitude'))::numeric;
    v_lon := (private.clean(p_location ->> 'longitude'))::numeric;
    v_accuracy := (private.clean(p_location ->> 'accuracy_m'))::numeric;
    v_mocked := (p_location ->> 'mocked')::boolean;
    begin
        v_device_time := (p_location ->> 'device_time')::timestamptz;
    exception when others then
        v_device_time := null;
    end;
    if v_lat is null or v_lon is null then
        v_lat := null;
        v_lon := null;
    end if;

    -- Geofence check, on the server.
    v_radius := coalesce(v_school.attendance_radius_m, v_policy.default_radius_m);
    if v_lat is null then
        v_result := 'no_location';
    elsif v_school.latitude is null or v_school.longitude is null then
        v_result := 'no_geofence';
    else
        v_distance := private.distance_m(v_lat, v_lon, v_school.latitude, v_school.longitude);
        v_result := case when v_distance <= v_radius then 'inside' else 'outside' end;
    end if;

    if v_result in ('outside', 'no_location') and v_policy.geofence_mode = 'block' then
        insert into public.attendance_exceptions (
            organisation_id, district_id, school_id, unit_id, attempted_by, attempted_by_name, session_date,
            reason, blocked, latitude, longitude, accuracy_m, location_mocked, distance_m, geofence_radius_m
        ) values (
            v_unit.organisation_id, v_unit.district_id, v_unit.school_id, v_unit.id, auth.uid(), v_actor_name, p_session_date,
            case when v_result = 'outside' then 'outside_geofence' else 'no_location' end, true,
            v_lat, v_lon, v_accuracy, v_mocked, v_distance, v_radius
        );
        perform private.audit(v_unit.organisation_id, 'attendance.blocked', 'unit', v_unit.id,
            jsonb_build_object('session_date', p_session_date, 'geofence_result', v_result,
                               'distance_m', v_distance, 'radius_m', v_radius));
        return jsonb_build_object('blocked', true, 'geofence_result', v_result,
                                  'distance_m', v_distance, 'radius_m', v_radius);
    end if;

    insert into public.attendance_sessions (
        organisation_id, district_id, school_id, unit_id, session_date, title,
        submitted_by, submitted_by_name, device_time, device_info, latitude, longitude, accuracy_m, location_mocked,
        geofence_latitude, geofence_longitude, geofence_radius_m, distance_m, geofence_result
    ) values (
        v_unit.organisation_id, v_unit.district_id, v_unit.school_id, v_unit.id, p_session_date, v_title,
        auth.uid(), v_actor_name, v_device_time, v_device_info, v_lat, v_lon, v_accuracy, v_mocked,
        v_school.latitude, v_school.longitude, v_radius, v_distance, v_result
    )
    returning id into v_session_id;

    insert into public.attendance_records (session_id, member_id, status)
    select v_session_id, (r ->> 'member_id')::uuid, r ->> 'status'
    from jsonb_array_elements(p_records) as r;

    if v_result in ('outside', 'no_location') then
        insert into public.attendance_exceptions (
            organisation_id, district_id, school_id, unit_id, session_id, attempted_by, attempted_by_name, session_date,
            reason, blocked, latitude, longitude, accuracy_m, location_mocked, distance_m, geofence_radius_m
        ) values (
            v_unit.organisation_id, v_unit.district_id, v_unit.school_id, v_unit.id, v_session_id, auth.uid(), v_actor_name,
            p_session_date, case when v_result = 'outside' then 'outside_geofence' else 'no_location' end, false,
            v_lat, v_lon, v_accuracy, v_mocked, v_distance, v_radius
        );
    end if;

    select jsonb_build_object(
               'present', count(*) filter (where status = 'present'),
               'absent', count(*) filter (where status = 'absent'),
               'leave', count(*) filter (where status = 'leave'))
    into v_counts
    from public.attendance_records where session_id = v_session_id;

    perform private.audit(v_unit.organisation_id, 'attendance.submitted', 'attendance_session', v_session_id,
        v_counts || jsonb_build_object('unit_id', v_unit.id, 'session_date', p_session_date, 'title', v_title,
                                      'geofence_result', v_result, 'distance_m', v_distance));

    return v_counts || jsonb_build_object('blocked', false, 'session_id', v_session_id,
        'geofence_result', v_result, 'distance_m', v_distance, 'radius_m', v_radius);
end;
$$;

-- ---------------------------------------------------------------------------
-- 8. Authorised correction
-- ---------------------------------------------------------------------------

create function public.correct_attendance(p_record_id uuid, p_status text, p_reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_record public.attendance_records%rowtype;
    v_session public.attendance_sessions%rowtype;
    v_reason text := private.clean(p_reason);
begin
    select * into v_record from public.attendance_records where id = p_record_id for update;
    select * into v_session from public.attendance_sessions where id = v_record.session_id;
    if v_record.id is null
       or not private.has_permission_over(
           'attendance.correct', v_session.organisation_id, v_session.district_id,
           v_session.school_id, v_session.unit_id) then
        raise exception 'Not allowed to correct this attendance' using errcode = '42501';
    end if;
    if v_session.submitted_by = auth.uid() then
        raise exception 'You submitted this roll. Ask another authorised person to correct it'
            using errcode = '42501';
    end if;
    if p_status is null or p_status not in ('present', 'absent', 'leave') then
        raise exception 'Choose present, absent or leave' using errcode = '22023';
    end if;
    if v_reason is null or length(v_reason) < 5 then
        raise exception 'Give a reason for the correction (at least 5 characters)' using errcode = '22023';
    end if;
    if p_status = v_record.status then
        raise exception 'The status is already %', p_status using errcode = '22023';
    end if;

    update public.attendance_records
    set status = p_status, corrected_at = now(), corrected_by = auth.uid(), correction_reason = v_reason
    where id = p_record_id;

    perform private.audit(v_session.organisation_id, 'attendance.corrected', 'attendance_record', p_record_id,
        jsonb_build_object(
            'session_id', v_session.id, 'member_id', v_record.member_id, 'reason', v_reason,
            'old', jsonb_build_object('status', v_record.status),
            'new', jsonb_build_object('status', p_status)));
end;
$$;

-- ---------------------------------------------------------------------------
-- 9. Policy settings
-- ---------------------------------------------------------------------------

create function public.update_attendance_settings(
    p_organisation_id uuid,
    p_geofence_mode text,
    p_default_radius_m integer,
    p_late_submission_days integer
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_old jsonb;
    v_new jsonb := jsonb_build_object('geofence_mode', p_geofence_mode,
        'default_radius_m', p_default_radius_m, 'late_submission_days', p_late_submission_days);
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

    insert into public.attendance_settings (
        organisation_id, geofence_mode, default_radius_m, late_submission_days, updated_at, updated_by
    ) values (
        p_organisation_id, p_geofence_mode, p_default_radius_m, p_late_submission_days, now(), auth.uid()
    )
    on conflict (organisation_id) do update set
        geofence_mode = excluded.geofence_mode,
        default_radius_m = excluded.default_radius_m,
        late_submission_days = excluded.late_submission_days,
        updated_at = excluded.updated_at,
        updated_by = excluded.updated_by;

    perform private.audit(p_organisation_id, 'attendance_settings.updated', 'organisation',
        p_organisation_id, v_changes);
end;
$$;

-- ---------------------------------------------------------------------------
-- 10. Attendance percentage (runs as the caller: RLS decides the scope)
-- ---------------------------------------------------------------------------

create function public.attendance_percentages(p_from date, p_to date)
returns table (
    member_id uuid,
    member_code text,
    full_name text,
    unit_id uuid,
    present integer,
    absent integer,
    on_leave integer,
    percentage numeric
)
language sql
stable
security invoker
set search_path = ''
as $$
    select m.id, m.member_code, m.full_name, m.unit_id,
           count(*) filter (where r.status = 'present')::integer,
           count(*) filter (where r.status = 'absent')::integer,
           count(*) filter (where r.status = 'leave')::integer,
           case when count(*) filter (where r.status in ('present', 'absent')) = 0 then null
                else round(100.0 * count(*) filter (where r.status = 'present')
                           / count(*) filter (where r.status in ('present', 'absent')), 1)
           end
    from public.attendance_records as r
    join public.attendance_sessions as s on s.id = r.session_id
    join public.members as m on m.id = r.member_id
    where s.session_date between p_from and p_to
    group by m.id, m.member_code, m.full_name, m.unit_id
    order by m.full_name, m.member_code;
$$;

/** One row per session in range with its counts (runs as the caller: RLS decides the scope). */
create function public.attendance_session_summaries(p_from date, p_to date)
returns table (
    id uuid,
    session_date date,
    title text,
    unit_id uuid,
    school_id uuid,
    submitted_at timestamptz,
    submitted_by_name text,
    geofence_result text,
    distance_m numeric,
    present integer,
    absent integer,
    on_leave integer,
    corrected integer
)
language sql
stable
security invoker
set search_path = ''
as $$
    select s.id, s.session_date, s.title, s.unit_id, s.school_id, s.submitted_at,
           s.submitted_by_name, s.geofence_result, s.distance_m,
           count(*) filter (where r.status = 'present')::integer,
           count(*) filter (where r.status = 'absent')::integer,
           count(*) filter (where r.status = 'leave')::integer,
           count(*) filter (where r.corrected_at is not null)::integer
    from public.attendance_sessions as s
    left join public.attendance_records as r on r.session_id = s.id
    where s.session_date between p_from and p_to
    group by s.id
    order by s.session_date desc, s.submitted_at desc;
$$;

-- ---------------------------------------------------------------------------
-- 11. Grants
-- ---------------------------------------------------------------------------

revoke all on function public.attendance_context(uuid) from public, anon;
revoke all on function public.submit_attendance(uuid, date, text, jsonb, jsonb) from public, anon;
revoke all on function public.correct_attendance(uuid, text, text) from public, anon;
revoke all on function public.update_attendance_settings(uuid, text, integer, integer) from public, anon;
revoke all on function public.attendance_percentages(date, date) from public, anon;
revoke all on function public.attendance_session_summaries(date, date) from public, anon;

grant execute on function public.attendance_context(uuid) to authenticated;
grant execute on function public.submit_attendance(uuid, date, text, jsonb, jsonb) to authenticated;
grant execute on function public.correct_attendance(uuid, text, text) to authenticated;
grant execute on function public.update_attendance_settings(uuid, text, integer, integer) to authenticated;
grant execute on function public.attendance_percentages(date, date) to authenticated;
grant execute on function public.attendance_session_summaries(date, date) to authenticated;
