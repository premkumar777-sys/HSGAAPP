-- Camps and events (PRD §18, §22 "camp/event approaching", §27 "camp/event
-- approval", §30 "camp/event attendance").
--
-- First part: planning, approval, head and staff, programme schedule,
-- registration of members by their leaders, daily camp attendance with a
-- location check against the event's own site, reminders, cancellation and
-- the final report. Budget and expenditure wait for HSGA's finance rules;
-- photos and documents come when the documents module gains event owners.
--
-- Levels: a state event is open to every unit; a district event to the
-- units of that district; a school event to that school's units.
--
-- Status: draft → submitted → approved (or rejected → edited → submitted
-- again) → completed (final report). An approved event can be cancelled.
-- Approval comes from the level above the event, never from its creator:
-- school events from the district (or state), district and state events
-- from state-level users holding events.approve.
--
-- Tables are read and written only through the functions below.

-- ---------------------------------------------------------------------------
-- 1. Permissions
-- ---------------------------------------------------------------------------

insert into public.permissions (code, description) values
    ('events.read', 'See approved camps and events in your area'),
    ('events.manage', 'Plan camps and events in your area, assign staff and write the final report'),
    ('events.approve', 'Approve or reject camps and events planned below your level'),
    ('events.register', 'Register your unit''s members for camps and events');

insert into public.role_permissions (role_id, permission_id)
select r.id, p.id
from (values
    ('super_admin', 'events.read'), ('super_admin', 'events.manage'), ('super_admin', 'events.approve'),
    ('super_admin', 'events.register'),
    ('state_official', 'events.read'), ('state_official', 'events.manage'), ('state_official', 'events.approve'),
    ('secretary', 'events.read'),
    ('treasurer', 'events.read'),
    ('district_official', 'events.read'), ('district_official', 'events.manage'),
    ('district_official', 'events.approve'), ('district_official', 'events.register'),
    ('school_coordinator', 'events.read'), ('school_coordinator', 'events.manage'),
    ('school_coordinator', 'events.register'),
    ('scout_master', 'events.read'), ('scout_master', 'events.register'),
    ('guide_captain', 'events.read'), ('guide_captain', 'events.register')
) as grant_row (role_code, permission_code)
join public.roles as r on r.code = grant_row.role_code
join public.permissions as p on p.code = grant_row.permission_code;

-- ---------------------------------------------------------------------------
-- 2. Tables
-- ---------------------------------------------------------------------------

create sequence private.event_number_seq;

create table public.events (
    id uuid primary key default gen_random_uuid(),
    organisation_id uuid not null references public.organisations (id),
    event_code text not null unique,
    title text not null,
    kind text not null,
    level text not null,
    district_id uuid references public.districts (id),
    school_id uuid references public.schools (id),
    open_to text not null default 'all',
    status text not null default 'draft',
    description text,
    venue text not null,
    latitude numeric(9, 6),
    longitude numeric(9, 6),
    radius_m integer not null default 300,
    starts_on date not null,
    ends_on date not null,
    start_time time,
    end_time time,
    registration_closes_on date,
    capacity integer,
    requirements text,
    emergency_contacts text,
    head_user_id uuid references auth.users (id),
    created_by uuid references auth.users (id),
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),
    submitted_at timestamptz,
    decided_by uuid references auth.users (id),
    decided_at timestamptz,
    decision_note text,
    cancelled_at timestamptz,
    cancel_reason text,
    report_summary text,
    report_submitted_by uuid references auth.users (id),
    report_submitted_at timestamptz,
    reminder_sent_at timestamptz,
    constraint events_title_length check (char_length(title) between 3 and 150),
    constraint events_kind_valid
        check (kind in ('camp', 'rally', 'jamboree', 'hike', 'training_camp', 'competition', 'service', 'other')),
    constraint events_level_valid check (level in ('state', 'district', 'school')),
    constraint events_level_scope check (
        (level = 'state' and district_id is null and school_id is null)
        or (level = 'district' and district_id is not null and school_id is null)
        or (level = 'school' and district_id is not null and school_id is not null)),
    constraint events_open_to_valid check (open_to in ('all', 'scouts', 'guides')),
    constraint events_status_valid
        check (status in ('draft', 'submitted', 'approved', 'rejected', 'cancelled', 'completed')),
    constraint events_dates_valid check (ends_on >= starts_on and ends_on <= starts_on + 30),
    constraint events_registration_closes_valid
        check (registration_closes_on is null or registration_closes_on <= ends_on),
    constraint events_capacity_valid check (capacity is null or capacity between 1 and 20000),
    constraint events_radius_valid check (radius_m between 25 and 5000),
    constraint events_location_pair check ((latitude is null) = (longitude is null)),
    constraint events_latitude_range check (latitude is null or latitude between -90 and 90),
    constraint events_longitude_range check (longitude is null or longitude between -180 and 180),
    constraint events_venue_length check (char_length(venue) between 2 and 200),
    constraint events_text_lengths check (
        coalesce(char_length(description), 0) <= 4000
        and coalesce(char_length(requirements), 0) <= 2000
        and coalesce(char_length(emergency_contacts), 0) <= 1000
        and coalesce(char_length(report_summary), 0) <= 8000)
);

create index events_scope on public.events (organisation_id, district_id, school_id);
create index events_dates on public.events (starts_on, ends_on);

create table public.event_staff (
    event_id uuid not null references public.events (id) on delete cascade,
    user_id uuid not null references auth.users (id),
    duty text,
    added_by uuid references auth.users (id),
    added_at timestamptz not null default now(),
    primary key (event_id, user_id),
    constraint event_staff_duty_length check (duty is null or char_length(duty) <= 80)
);

create table public.event_schedule_items (
    id uuid primary key default gen_random_uuid(),
    event_id uuid not null references public.events (id) on delete cascade,
    day date not null,
    starts_at time,
    ends_at time,
    title text not null,
    details text,
    constraint event_schedule_title_length check (char_length(title) between 2 and 150),
    constraint event_schedule_details_length check (details is null or char_length(details) <= 1000),
    constraint event_schedule_times check (ends_at is null or starts_at is null or ends_at > starts_at)
);
create index event_schedule_event_day on public.event_schedule_items (event_id, day, starts_at);

create table public.event_registrations (
    event_id uuid not null references public.events (id) on delete cascade,
    member_id uuid not null references public.members (id),
    unit_id uuid not null references public.units (id),
    status text not null default 'registered',
    registered_by uuid references auth.users (id),
    registered_at timestamptz not null default now(),
    withdrawn_by uuid references auth.users (id),
    withdrawn_at timestamptz,
    primary key (event_id, member_id),
    constraint event_registrations_status_valid check (status in ('registered', 'withdrawn'))
);
create index event_registrations_unit on public.event_registrations (unit_id);

-- One roll call per submission, with its location evidence.
create table public.event_roll_calls (
    id uuid primary key default gen_random_uuid(),
    event_id uuid not null references public.events (id) on delete cascade,
    roll_date date not null,
    submitted_by uuid references auth.users (id),
    submitted_at timestamptz not null default now(),
    device_time timestamptz,
    latitude numeric(9, 6),
    longitude numeric(9, 6),
    accuracy_m numeric(8, 1),
    location_mocked boolean,
    radius_m integer,
    distance_m numeric(10, 1),
    geofence_result text not null,
    blocked boolean not null default false,
    constraint event_roll_calls_result_valid
        check (geofence_result in ('inside', 'outside', 'no_location', 'no_geofence'))
);
create index event_roll_calls_event_date on public.event_roll_calls (event_id, roll_date);

create table public.event_attendance (
    id uuid primary key default gen_random_uuid(),
    event_id uuid not null references public.events (id) on delete cascade,
    member_id uuid not null references public.members (id),
    attendance_date date not null,
    status text not null,
    roll_call_id uuid not null references public.event_roll_calls (id),
    corrected_by uuid references auth.users (id),
    corrected_at timestamptz,
    correction_reason text,
    -- One mark per member per day; changes go through the audited correction.
    unique (event_id, member_id, attendance_date),
    constraint event_attendance_status_valid check (status in ('present', 'absent'))
);

alter table public.events enable row level security;
alter table public.event_staff enable row level security;
alter table public.event_schedule_items enable row level security;
alter table public.event_registrations enable row level security;
alter table public.event_roll_calls enable row level security;
alter table public.event_attendance enable row level security;
revoke all on public.events, public.event_staff, public.event_schedule_items, public.event_registrations,
    public.event_roll_calls, public.event_attendance from public, anon, authenticated;

-- Event notifications.
alter table public.notifications drop constraint notifications_kind_valid;
alter table public.notifications add constraint notifications_kind_valid
    check (kind in ('attendance_exception', 'security_alert', 'document_expiry', 'event'));

-- ---------------------------------------------------------------------------
-- 3. Who may do what with an event
-- ---------------------------------------------------------------------------

/** The caller's permission covers the event's whole area (at or above its level). */
create function private.event_covers(p_permission text, p_event public.events)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
    select coalesce(private.has_permission_over(p_permission, p_event.organisation_id, p_event.district_id,
                                                p_event.school_id, null), false);
$$;

create function private.is_event_staff(p_event public.events)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
    -- coalesce: never "unknown", which a caller's "if not ..." would let through.
    select coalesce(private.is_active_user()
       and (p_event.head_user_id = auth.uid()
            or exists (select 1 from public.event_staff as s
                       where s.event_id = p_event.id and s.user_id = auth.uid())), false);
$$;

/** Approval comes from the level above the event, and never from its creator. */
create function private.can_approve_event(p_event public.events)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
    select coalesce(p_event.created_by is distinct from auth.uid()
       and case p_event.level
               when 'school' then private.has_permission_over('events.approve', p_event.organisation_id,
                                                              p_event.district_id, null, null)
               else private.has_permission_over('events.approve', p_event.organisation_id, null, null, null)
           end, false);
$$;

/** Runs the event on the day: head, staff, or a manager over its area. */
create function private.can_run_event(p_event public.events)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
    select coalesce(private.is_event_staff(p_event) or private.event_covers('events.manage', p_event), false);
$$;

create function private.can_see_event(p_event public.events)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
    select coalesce(private.can_run_event(p_event)
        or (p_event.status = 'submitted' and private.can_approve_event(p_event))
        or (p_event.status in ('approved', 'cancelled', 'completed')
            and private.has_permission('events.read', p_event.organisation_id, p_event.district_id,
                                       p_event.school_id)), false);
$$;

/** The member's unit is inside the event's area and section. */
create function private.member_fits_event(p_member public.members, p_event public.events)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
    select p_member.organisation_id = p_event.organisation_id
       and (p_event.district_id is null or p_member.district_id = p_event.district_id)
       and (p_event.school_id is null or p_member.school_id = p_event.school_id)
       and (p_event.open_to = 'all'
            or exists (select 1 from public.units as u
                       where u.id = p_member.unit_id and u.wing = p_event.open_to));
$$;

create function private.event_registration_open(p_event public.events)
returns boolean
language sql
stable
set search_path = ''
as $$
    select p_event.status = 'approved'
       and private.today_ist() <= coalesce(p_event.registration_closes_on, p_event.starts_on);
$$;

revoke all on function private.event_covers(text, public.events), private.is_event_staff(public.events),
    private.can_approve_event(public.events), private.can_run_event(public.events),
    private.can_see_event(public.events), private.member_fits_event(public.members, public.events),
    private.event_registration_open(public.events)
    from public, anon, authenticated;

create function private.load_event(p_event_id uuid)
returns public.events
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
    v_event public.events;
begin
    select * into v_event from public.events where id = p_event_id;
    if v_event.id is null or not private.can_see_event(v_event) then
        raise exception 'Event not found' using errcode = '42501';
    end if;
    return v_event;
end;
$$;

revoke all on function private.load_event(uuid) from public, anon, authenticated;

create function private.notify_event(p_event public.events, p_users uuid[], p_title text, p_body text)
returns void
language sql
security definer
set search_path = ''
as $$
    insert into public.notifications (organisation_id, user_id, kind, title, body, link, entity_type, entity_id)
    select distinct p_event.organisation_id, u, 'event', left(p_title, 120), left(p_body, 500),
           '/events/' || p_event.id::text, 'event', p_event.id
    from unnest(p_users) as u
    where u is not null and u is distinct from auth.uid();
$$;

revoke all on function private.notify_event(public.events, uuid[], text, text) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 4. Planning and approval
-- ---------------------------------------------------------------------------

/**
 * Creates (p_event_id null) or edits a draft or rejected event.
 * p_details: title, kind, level, district_id, school_id, open_to, description,
 * venue, latitude, longitude, radius_m, starts_on, ends_on, start_time,
 * end_time, registration_closes_on, capacity, requirements,
 * emergency_contacts, head_user_id.
 */
create function public.save_event(p_event_id uuid, p_details jsonb)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_old public.events;
    v_new public.events;
    v_org uuid;
    v_level text := private.clean(p_details ->> 'level');
    v_district uuid;
    v_school uuid;
    v_school_row public.schools;
begin
    if not private.is_active_user() then
        raise exception 'Not signed in' using errcode = '42501';
    end if;

    if p_event_id is not null then
        select * into v_old from public.events where id = p_event_id for update;
        if v_old.id is null or not private.event_covers('events.manage', v_old) then
            raise exception 'Not allowed to edit this event' using errcode = '42501';
        end if;
        if v_old.status not in ('draft', 'rejected') then
            raise exception 'Only a draft or a returned event can be edited.' using errcode = '22023';
        end if;
        v_org := v_old.organisation_id;
    else
        v_org := (p_details ->> 'organisation_id')::uuid;
    end if;

    -- Where the event belongs.
    if v_level = 'state' then
        v_district := null;
        v_school := null;
    elsif v_level = 'district' then
        v_district := (p_details ->> 'district_id')::uuid;
        v_school := null;
        if not exists (select 1 from public.districts where id = v_district and organisation_id = v_org) then
            raise exception 'Choose the district.' using errcode = '22023';
        end if;
    elsif v_level = 'school' then
        select * into v_school_row from public.schools
        where id = (p_details ->> 'school_id')::uuid and organisation_id = v_org;
        if v_school_row.id is null then
            raise exception 'Choose the school.' using errcode = '22023';
        end if;
        v_school := v_school_row.id;
        v_district := v_school_row.district_id;
    else
        raise exception 'Choose state, district or school level.' using errcode = '22023';
    end if;

    if not private.has_permission_over('events.manage', v_org, v_district, v_school, null) then
        raise exception 'Not allowed to plan events at this level' using errcode = '42501';
    end if;

    if v_old.id is not null then
        v_new := v_old;
    end if;
    v_new.organisation_id := v_org;
    v_new.title := private.clean(p_details ->> 'title');
    v_new.kind := private.clean(p_details ->> 'kind');
    v_new.level := v_level;
    v_new.district_id := v_district;
    v_new.school_id := v_school;
    v_new.open_to := coalesce(private.clean(p_details ->> 'open_to'), 'all');
    v_new.description := private.clean(p_details ->> 'description');
    v_new.venue := private.clean(p_details ->> 'venue');
    v_new.latitude := (private.clean(p_details ->> 'latitude'))::numeric;
    v_new.longitude := (private.clean(p_details ->> 'longitude'))::numeric;
    v_new.radius_m := coalesce((private.clean(p_details ->> 'radius_m'))::integer, 300);
    v_new.starts_on := (private.clean(p_details ->> 'starts_on'))::date;
    v_new.ends_on := coalesce((private.clean(p_details ->> 'ends_on'))::date, v_new.starts_on);
    v_new.start_time := (private.clean(p_details ->> 'start_time'))::time;
    v_new.end_time := (private.clean(p_details ->> 'end_time'))::time;
    v_new.registration_closes_on := (private.clean(p_details ->> 'registration_closes_on'))::date;
    v_new.capacity := (private.clean(p_details ->> 'capacity'))::integer;
    v_new.requirements := private.clean(p_details ->> 'requirements');
    v_new.emergency_contacts := private.clean(p_details ->> 'emergency_contacts');
    v_new.head_user_id := (private.clean(p_details ->> 'head_user_id'))::uuid;

    if v_new.title is null then
        raise exception 'Enter the event name.' using errcode = '22023';
    end if;
    if v_new.venue is null then
        raise exception 'Enter the venue.' using errcode = '22023';
    end if;
    if v_new.starts_on is null then
        raise exception 'Enter the start date.' using errcode = '22023';
    end if;
    if p_event_id is null and v_new.starts_on < private.today_ist() then
        raise exception 'The start date has passed.' using errcode = '22023';
    end if;
    -- The head must hold a role in this organisation.
    if v_new.head_user_id is not null and not exists (
        select 1 from public.user_assignments as a
        where a.user_id = v_new.head_user_id and a.organisation_id = v_org) then
        raise exception 'Choose a camp head who has a role in HSGA.' using errcode = '22023';
    end if;

    if p_event_id is null then
        v_new.id := gen_random_uuid();
        v_new.event_code := 'EVT-' || to_char(private.today_ist(), 'YYYY') || '-'
                            || lpad(nextval('private.event_number_seq')::text, 4, '0');
        v_new.status := 'draft';
        v_new.created_by := auth.uid();
        v_new.created_at := now();
        v_new.updated_at := now();
        insert into public.events select v_new.*;
        perform private.audit(v_org, 'event.created', 'event', v_new.id,
            jsonb_build_object('event_code', v_new.event_code, 'title', v_new.title, 'level', v_new.level,
                               'starts_on', v_new.starts_on, 'ends_on', v_new.ends_on));
    else
        v_new.updated_at := now();
        update public.events set
            title = v_new.title, kind = v_new.kind, level = v_new.level, district_id = v_new.district_id,
            school_id = v_new.school_id, open_to = v_new.open_to, description = v_new.description,
            venue = v_new.venue, latitude = v_new.latitude, longitude = v_new.longitude, radius_m = v_new.radius_m,
            starts_on = v_new.starts_on, ends_on = v_new.ends_on, start_time = v_new.start_time,
            end_time = v_new.end_time, registration_closes_on = v_new.registration_closes_on,
            capacity = v_new.capacity, requirements = v_new.requirements,
            emergency_contacts = v_new.emergency_contacts, head_user_id = v_new.head_user_id,
            updated_at = v_new.updated_at
        where id = p_event_id;
        perform private.audit(v_org, 'event.updated', 'event', p_event_id,
            private.diff(to_jsonb(v_old) - 'updated_at', to_jsonb(v_new) - 'updated_at'));
    end if;
    return v_new.id;
end;
$$;

create function public.submit_event(p_event_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_event public.events;
    v_approvers uuid[];
begin
    select * into v_event from public.events where id = p_event_id for update;
    if v_event.id is null or not private.event_covers('events.manage', v_event) then
        raise exception 'Not allowed to submit this event' using errcode = '42501';
    end if;
    if v_event.status not in ('draft', 'rejected') then
        raise exception 'This event has already been sent for approval.' using errcode = '22023';
    end if;
    if v_event.ends_on < private.today_ist() then
        raise exception 'The event dates have passed. Change them first.' using errcode = '22023';
    end if;

    update public.events set status = 'submitted', submitted_at = now(), decision_note = null
    where id = p_event_id;
    perform private.audit(v_event.organisation_id, 'event.submitted', 'event', p_event_id, '{}'::jsonb);

    select array_agg(u) into v_approvers
    from private.users_with_permission_over('events.approve', v_event.organisation_id,
             case when v_event.level = 'school' then v_event.district_id end, null, null) as u
    where u is distinct from v_event.created_by;
    perform private.notify_event(v_event, v_approvers, 'Event to approve: ' || v_event.title,
        v_event.title || ' (' || to_char(v_event.starts_on, 'FMDD Mon YYYY') || ', ' || v_event.venue
        || ') is waiting for your approval.');
end;
$$;

create function public.decide_event(p_event_id uuid, p_approve boolean, p_note text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_event public.events;
    v_note text := private.clean(p_note);
begin
    select * into v_event from public.events where id = p_event_id for update;
    if v_event.id is null or not private.can_approve_event(v_event) then
        raise exception 'Not allowed to approve this event' using errcode = '42501';
    end if;
    if v_event.status <> 'submitted' then
        raise exception 'This event is not waiting for approval.' using errcode = '22023';
    end if;
    if p_approve is null then
        raise exception 'Choose approve or return.' using errcode = '22023';
    end if;
    if not p_approve and v_note is null then
        raise exception 'Say what needs to change.' using errcode = '22023';
    end if;
    if char_length(coalesce(v_note, '')) > 1000 then
        raise exception 'Keep the note under 1,000 characters.' using errcode = '22023';
    end if;

    update public.events
    set status = case when p_approve then 'approved' else 'rejected' end,
        decided_by = auth.uid(), decided_at = now(), decision_note = v_note
    where id = p_event_id;
    perform private.audit(v_event.organisation_id, case when p_approve then 'event.approved' else 'event.rejected' end,
                          'event', p_event_id, jsonb_build_object('note', v_note));
    perform private.notify_event(v_event, array[v_event.created_by, v_event.head_user_id],
        case when p_approve then 'Event approved: ' else 'Event returned: ' end || v_event.title,
        case when p_approve
             then v_event.title || ' is approved. Leaders in its area can now register members.'
             else v_event.title || ' was returned for changes: ' || v_note end);
end;
$$;

create function public.cancel_event(p_event_id uuid, p_reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_event public.events;
    v_reason text := private.clean(p_reason);
    v_users uuid[];
begin
    select * into v_event from public.events where id = p_event_id for update;
    if v_event.id is null
       or not (private.event_covers('events.manage', v_event) or private.can_approve_event(v_event)) then
        raise exception 'Not allowed to cancel this event' using errcode = '42501';
    end if;
    if v_event.status in ('cancelled', 'completed') then
        raise exception 'This event is already closed.' using errcode = '22023';
    end if;
    if v_reason is null or char_length(v_reason) > 500 then
        raise exception 'Give the reason (up to 500 characters).' using errcode = '22023';
    end if;

    update public.events set status = 'cancelled', cancelled_at = now(), cancel_reason = v_reason
    where id = p_event_id;
    perform private.audit(v_event.organisation_id, 'event.cancelled', 'event', p_event_id,
                          jsonb_build_object('reason', v_reason, 'previous_status', v_event.status));

    if v_event.status = 'approved' then
        -- Staff, and the leaders of every unit with registered members.
        select array_agg(distinct u) into v_users
        from (
            select s.user_id as u from public.event_staff as s where s.event_id = p_event_id
            union select v_event.head_user_id
            union select v_event.created_by
            union
            select l
            from public.event_registrations as r
            join public.units as un on un.id = r.unit_id
            cross join lateral private.users_with_permission_over(
                'events.register', un.organisation_id, un.district_id, un.school_id, un.id) as l
            where r.event_id = p_event_id and r.status = 'registered'
        ) as everyone;
        perform private.notify_event(v_event, v_users, 'Event cancelled: ' || v_event.title,
            v_event.title || ' (' || to_char(v_event.starts_on, 'FMDD Mon YYYY') || ') is cancelled: ' || v_reason);
    end if;
end;
$$;

-- ---------------------------------------------------------------------------
-- 5. Staff and programme schedule
-- ---------------------------------------------------------------------------

/** People who may be made head or staff: anyone with a role inside the event's area or above it. */
create function public.event_staff_options(p_organisation_id uuid, p_district_id uuid, p_school_id uuid)
returns table (user_id uuid, display_name text, role_name text)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
    if not private.has_permission('events.manage', p_organisation_id, p_district_id, p_school_id) then
        raise exception 'Not allowed to plan events here' using errcode = '42501';
    end if;
    return query
    select distinct on (a.user_id) a.user_id, coalesce(p.display_name, 'User'), r.name
    from public.user_assignments as a
    join public.roles as r on r.id = a.role_id
    join auth.users as u on u.id = a.user_id
    left join public.profiles as p on p.id = a.user_id
    where a.organisation_id = p_organisation_id
      and r.code <> 'member'
      and u.deleted_at is null and (u.banned_until is null or u.banned_until <= now())
      and (p_district_id is null or a.district_id is null or a.district_id = p_district_id)
      and (p_school_id is null or a.school_id is null or a.school_id = p_school_id)
    order by a.user_id, r.name;
end;
$$;

create function public.set_event_staff(p_event_id uuid, p_user_id uuid, p_duty text, p_remove boolean default false)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_event public.events;
    v_duty text := private.clean(p_duty);
begin
    select * into v_event from public.events where id = p_event_id;
    if v_event.id is null or not private.event_covers('events.manage', v_event) then
        raise exception 'Not allowed to change this event''s staff' using errcode = '42501';
    end if;
    if v_event.status in ('cancelled', 'completed') then
        raise exception 'This event is closed.' using errcode = '22023';
    end if;
    if p_remove then
        delete from public.event_staff where event_id = p_event_id and user_id = p_user_id;
        if found then
            perform private.audit(v_event.organisation_id, 'event.staff_removed', 'event', p_event_id,
                                  jsonb_build_object('user_id', p_user_id));
        end if;
        return;
    end if;
    if not exists (select 1 from public.event_staff_options(v_event.organisation_id, v_event.district_id,
                                                            v_event.school_id) as o where o.user_id = p_user_id) then
        raise exception 'Choose someone with a role in this event''s area.' using errcode = '22023';
    end if;
    if char_length(coalesce(v_duty, '')) > 80 then
        raise exception 'Keep the duty under 80 characters.' using errcode = '22023';
    end if;
    insert into public.event_staff (event_id, user_id, duty, added_by)
    values (p_event_id, p_user_id, v_duty, auth.uid())
    on conflict (event_id, user_id) do update set duty = excluded.duty;
    perform private.audit(v_event.organisation_id, 'event.staff_added', 'event', p_event_id,
                          jsonb_build_object('user_id', p_user_id, 'duty', v_duty));
    perform private.notify_event(v_event, array[p_user_id], 'Camp duty: ' || v_event.title,
        'You are on the staff of ' || v_event.title || coalesce(' as ' || v_duty, '') || ', '
        || to_char(v_event.starts_on, 'FMDD Mon YYYY') || ' at ' || v_event.venue || '.');
end;
$$;

create function public.save_event_schedule_item(
    p_event_id uuid,
    p_item_id uuid,
    p_day date,
    p_starts_at time,
    p_ends_at time,
    p_title text,
    p_details text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_event public.events;
    v_id uuid := coalesce(p_item_id, gen_random_uuid());
begin
    select * into v_event from public.events where id = p_event_id;
    if v_event.id is null or not private.can_run_event(v_event) then
        raise exception 'Not allowed to change this event''s programme' using errcode = '42501';
    end if;
    if v_event.status in ('cancelled', 'completed') then
        raise exception 'This event is closed.' using errcode = '22023';
    end if;
    if p_day is null or p_day not between v_event.starts_on and v_event.ends_on then
        raise exception 'Choose a day between the event''s start and end dates.' using errcode = '22023';
    end if;
    if private.clean(p_title) is null then
        raise exception 'Enter what happens.' using errcode = '22023';
    end if;
    if p_item_id is not null and not exists (
        select 1 from public.event_schedule_items where id = p_item_id and event_id = p_event_id) then
        raise exception 'Programme item not found' using errcode = '22023';
    end if;

    insert into public.event_schedule_items as i (id, event_id, day, starts_at, ends_at, title, details)
    values (v_id, p_event_id, p_day, p_starts_at, p_ends_at, private.clean(p_title), private.clean(p_details))
    on conflict (id) do update
        set day = excluded.day, starts_at = excluded.starts_at, ends_at = excluded.ends_at,
            title = excluded.title, details = excluded.details;
    perform private.audit(v_event.organisation_id, 'event.programme_changed', 'event', p_event_id,
                          jsonb_build_object('day', p_day, 'title', private.clean(p_title)));
    return v_id;
end;
$$;

create function public.delete_event_schedule_item(p_item_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_event public.events;
    v_item public.event_schedule_items;
begin
    select * into v_item from public.event_schedule_items where id = p_item_id;
    select * into v_event from public.events where id = v_item.event_id;
    if v_item.id is null or not private.can_run_event(v_event) then
        raise exception 'Not allowed to change this event''s programme' using errcode = '42501';
    end if;
    delete from public.event_schedule_items where id = p_item_id;
    perform private.audit(v_event.organisation_id, 'event.programme_changed', 'event', v_event.id,
                          jsonb_build_object('removed', v_item.title, 'day', v_item.day));
end;
$$;

-- ---------------------------------------------------------------------------
-- 6. Registration
-- ---------------------------------------------------------------------------

/** Members the caller may register: active, in units they lead, inside the event's area and section. */
create function public.event_registration_candidates(p_event_id uuid)
returns table (member_id uuid, member_code text, full_name text, unit_id uuid, unit_name text,
               school_name text, registered boolean)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
    v_event public.events := private.load_event(p_event_id);
begin
    return query
    select m.id, m.member_code, m.full_name, u.id, u.name, s.name,
           exists (select 1 from public.event_registrations as r
                   where r.event_id = v_event.id and r.member_id = m.id and r.status = 'registered')
    from public.members as m
    join public.units as u on u.id = m.unit_id
    join public.schools as s on s.id = m.school_id
    where m.status = 'active'
      and private.member_fits_event(m, v_event)
      and private.has_permission_over('events.register', m.organisation_id, m.district_id, m.school_id, m.unit_id)
    order by s.name, u.name, m.full_name;
end;
$$;

create function public.register_event_members(p_event_id uuid, p_member_ids uuid[])
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_event public.events;
    v_count integer;
    v_taken integer;
begin
    select * into v_event from public.events where id = p_event_id for update;
    if v_event.id is null or not private.can_see_event(v_event) then
        raise exception 'Event not found' using errcode = '42501';
    end if;
    if not private.event_registration_open(v_event) then
        raise exception 'Registration for this event is closed.' using errcode = '22023';
    end if;
    if p_member_ids is null or cardinality(p_member_ids) = 0 then
        raise exception 'Choose at least one member.' using errcode = '22023';
    end if;
    if cardinality(p_member_ids) > 500 then
        raise exception 'Register at most 500 members at a time.' using errcode = '22023';
    end if;

    -- Every member: active, inside the event's area, in a unit the caller registers for.
    if exists (
        select 1 from unnest(p_member_ids) as want (id)
        left join public.members as m on m.id = want.id
        where m.id is null
           or m.status <> 'active'
           or not private.member_fits_event(m, v_event)
           or not private.has_permission_over('events.register', m.organisation_id, m.district_id,
                                              m.school_id, m.unit_id)
    ) then
        raise exception 'Some of these members cannot be registered for this event.' using errcode = '42501';
    end if;

    if v_event.capacity is not null then
        select count(*) into v_taken from public.event_registrations
        where event_id = p_event_id and status = 'registered' and member_id <> all (p_member_ids);
        if v_taken + cardinality(array(select distinct unnest(p_member_ids))) > v_event.capacity then
            raise exception 'Only % place(s) left.', greatest(v_event.capacity - v_taken, 0) using errcode = '22023';
        end if;
    end if;

    insert into public.event_registrations as r (event_id, member_id, unit_id, registered_by)
    select p_event_id, m.id, m.unit_id, auth.uid()
    from public.members as m where m.id = any (p_member_ids)
    on conflict (event_id, member_id) do update
        set status = 'registered', unit_id = excluded.unit_id, registered_by = excluded.registered_by,
            registered_at = now(), withdrawn_by = null, withdrawn_at = null
        where r.status = 'withdrawn';
    get diagnostics v_count = row_count;

    if v_count > 0 then
        perform private.audit(v_event.organisation_id, 'event.members_registered', 'event', p_event_id,
                              jsonb_build_object('count', v_count, 'member_ids', to_jsonb(p_member_ids)));
    end if;
    return v_count;
end;
$$;

create function public.withdraw_event_member(p_event_id uuid, p_member_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_event public.events;
    v_member public.members;
begin
    select * into v_event from public.events where id = p_event_id;
    select * into v_member from public.members where id = p_member_id;
    if v_event.id is null or v_member.id is null
       or not (private.has_permission_over('events.register', v_member.organisation_id, v_member.district_id,
                                           v_member.school_id, v_member.unit_id)
               or private.can_run_event(v_event)) then
        raise exception 'Not allowed to change this registration' using errcode = '42501';
    end if;
    if v_event.status <> 'approved' or private.today_ist() > v_event.ends_on then
        raise exception 'Registrations can only change while the event is open.' using errcode = '22023';
    end if;
    update public.event_registrations set status = 'withdrawn', withdrawn_by = auth.uid(), withdrawn_at = now()
    where event_id = p_event_id and member_id = p_member_id and status = 'registered';
    if not found then
        raise exception 'This member is not registered.' using errcode = '22023';
    end if;
    perform private.audit(v_event.organisation_id, 'event.member_withdrawn', 'event', p_event_id,
                          jsonb_build_object('member_id', p_member_id));
end;
$$;

-- ---------------------------------------------------------------------------
-- 7. Camp attendance (daily, with the event site as the geofence)
-- ---------------------------------------------------------------------------

/** Registered members the caller may see, with their mark for the day. */
create function public.event_attendance_sheet(p_event_id uuid, p_date date)
returns table (member_id uuid, member_code text, full_name text, unit_name text, school_name text,
               status text, record_id uuid)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
    v_event public.events := private.load_event(p_event_id);
    v_all boolean := private.can_run_event(v_event);
begin
    return query
    select m.id, m.member_code, m.full_name, u.name, s.name, a.status, a.id
    from public.event_registrations as r
    join public.members as m on m.id = r.member_id
    join public.units as u on u.id = r.unit_id
    join public.schools as s on s.id = u.school_id
    left join public.event_attendance as a
      on a.event_id = r.event_id and a.member_id = r.member_id and a.attendance_date = p_date
    where r.event_id = v_event.id and r.status = 'registered'
      and (v_all or private.can_see_member(m.id, 'members.read'))
    order by s.name, u.name, m.full_name;
end;
$$;

/**
 * Camp roll for one day. p_records: [{"member_id", "status": "present"|"absent"}]
 * for registered members not yet marked that day. p_location as in
 * submit_attendance. Returns {"blocked", "geofence_result", "distance_m",
 * "radius_m", "present", "absent"}. A blocked attempt is recorded, not raised.
 */
create function public.submit_event_attendance(p_event_id uuid, p_date date, p_records jsonb, p_location jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_event public.events;
    v_policy record;
    v_lat numeric;
    v_lon numeric;
    v_accuracy numeric;
    v_mocked boolean;
    v_device_time timestamptz;
    v_distance numeric;
    v_result text;
    v_roll uuid;
    v_count integer;
    v_counts jsonb;
begin
    select * into v_event from public.events where id = p_event_id;
    if v_event.id is null or not private.can_run_event(v_event) then
        raise exception 'Only the camp head, staff or organisers take the camp roll' using errcode = '42501';
    end if;
    if v_event.status not in ('approved', 'completed') then
        raise exception 'The camp roll opens once the event is approved.' using errcode = '22023';
    end if;
    if p_date is null or p_date not between v_event.starts_on and v_event.ends_on or p_date > private.today_ist() then
        raise exception 'Choose a day of the event, up to today.' using errcode = '22023';
    end if;

    if jsonb_typeof(p_records) is distinct from 'array' or jsonb_array_length(p_records) = 0 then
        raise exception 'Mark at least one member' using errcode = '22023';
    end if;
    if exists (select 1 from jsonb_array_elements(p_records) as r
               where r ->> 'status' is null or r ->> 'status' not in ('present', 'absent')) then
        raise exception 'Each member must be marked present or absent' using errcode = '22023';
    end if;
    select count(*) into v_count from jsonb_array_elements(p_records);
    if v_count <> (select count(distinct r ->> 'member_id') from jsonb_array_elements(p_records) as r) then
        raise exception 'A member is listed twice' using errcode = '22023';
    end if;
    if exists (
        select 1 from jsonb_array_elements(p_records) as r
        where not exists (select 1 from public.event_registrations as g
                          where g.event_id = p_event_id and g.member_id = (r ->> 'member_id')::uuid
                            and g.status = 'registered')
    ) then
        raise exception 'Only registered members can be marked. Refresh the list.' using errcode = '22023';
    end if;
    if exists (
        select 1 from jsonb_array_elements(p_records) as r
        join public.event_attendance as a
          on a.event_id = p_event_id and a.member_id = (r ->> 'member_id')::uuid and a.attendance_date = p_date
    ) then
        raise exception 'Some of these members are already marked for this day. Use a correction instead.'
            using errcode = '22023';
    end if;

    -- Location evidence, checked against the event site.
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
    if v_lat is null then
        v_result := 'no_location';
    elsif v_event.latitude is null then
        v_result := 'no_geofence';
    else
        v_distance := private.distance_m(v_lat, v_lon, v_event.latitude, v_event.longitude);
        v_result := case when v_distance <= v_event.radius_m then 'inside' else 'outside' end;
    end if;
    select * into v_policy from private.attendance_policy(v_event.organisation_id);

    insert into public.event_roll_calls (event_id, roll_date, submitted_by, device_time, latitude, longitude,
                                         accuracy_m, location_mocked, radius_m, distance_m, geofence_result, blocked)
    values (p_event_id, p_date, auth.uid(), v_device_time, v_lat, v_lon, v_accuracy, v_mocked, v_event.radius_m,
            v_distance, v_result, v_result in ('outside', 'no_location') and v_policy.geofence_mode = 'block')
    returning id into v_roll;

    if v_result in ('outside', 'no_location') and v_policy.geofence_mode = 'block' then
        perform private.audit(v_event.organisation_id, 'event.roll_blocked', 'event', p_event_id,
            jsonb_build_object('date', p_date, 'geofence_result', v_result, 'distance_m', v_distance));
        return jsonb_build_object('blocked', true, 'geofence_result', v_result,
                                  'distance_m', v_distance, 'radius_m', v_event.radius_m);
    end if;

    insert into public.event_attendance (event_id, member_id, attendance_date, status, roll_call_id)
    select p_event_id, (r ->> 'member_id')::uuid, p_date, r ->> 'status', v_roll
    from jsonb_array_elements(p_records) as r;

    select jsonb_build_object('present', count(*) filter (where status = 'present'),
                              'absent', count(*) filter (where status = 'absent'))
    into v_counts
    from public.event_attendance where roll_call_id = v_roll;

    perform private.audit(v_event.organisation_id, 'event.roll_submitted', 'event', p_event_id,
        v_counts || jsonb_build_object('date', p_date, 'geofence_result', v_result, 'distance_m', v_distance));
    return v_counts || jsonb_build_object('blocked', false, 'geofence_result', v_result,
                                          'distance_m', v_distance, 'radius_m', v_event.radius_m);
end;
$$;

create function public.correct_event_attendance(p_record_id uuid, p_status text, p_reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_record public.event_attendance;
    v_event public.events;
    v_reason text := private.clean(p_reason);
begin
    select * into v_record from public.event_attendance where id = p_record_id for update;
    select * into v_event from public.events where id = v_record.event_id;
    if v_record.id is null or not private.can_run_event(v_event) then
        raise exception 'Not allowed to correct this mark' using errcode = '42501';
    end if;
    if p_status not in ('present', 'absent') then
        raise exception 'Choose present or absent.' using errcode = '22023';
    end if;
    if v_reason is null or char_length(v_reason) > 500 then
        raise exception 'Give the reason for the correction (up to 500 characters).' using errcode = '22023';
    end if;
    if v_record.status = p_status then
        return;
    end if;
    update public.event_attendance
    set status = p_status, corrected_by = auth.uid(), corrected_at = now(), correction_reason = v_reason
    where id = p_record_id;
    perform private.audit(v_event.organisation_id, 'event.attendance_corrected', 'event', v_event.id,
        jsonb_build_object('member_id', v_record.member_id, 'date', v_record.attendance_date,
                           'old', v_record.status, 'new', p_status, 'reason', v_reason));
end;
$$;

-- ---------------------------------------------------------------------------
-- 8. Final report
-- ---------------------------------------------------------------------------

create function public.submit_event_report(p_event_id uuid, p_summary text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_event public.events;
    v_summary text := private.clean(p_summary);
begin
    select * into v_event from public.events where id = p_event_id for update;
    if v_event.id is null or not private.can_run_event(v_event) then
        raise exception 'Only the camp head, staff or organisers write the final report' using errcode = '42501';
    end if;
    if v_event.status <> 'approved' or private.today_ist() < v_event.starts_on then
        raise exception 'The final report can be written once the event has started.' using errcode = '22023';
    end if;
    if v_summary is null or char_length(v_summary) < 20 or char_length(v_summary) > 8000 then
        raise exception 'Write the report (20 to 8,000 characters).' using errcode = '22023';
    end if;
    update public.events
    set status = 'completed', report_summary = v_summary, report_submitted_by = auth.uid(),
        report_submitted_at = now()
    where id = p_event_id;
    perform private.audit(v_event.organisation_id, 'event.report_submitted', 'event', p_event_id,
                          jsonb_build_object('length', char_length(v_summary)));
end;
$$;

-- ---------------------------------------------------------------------------
-- 9. Reading
-- ---------------------------------------------------------------------------

/** Events the caller can see. p_when: upcoming (not yet ended), past, or all. */
create function public.list_events(p_when text default 'upcoming')
returns table (
    id uuid, event_code text, title text, kind text, level text, status text, venue text,
    starts_on date, ends_on date, district_name text, school_name text, open_to text,
    capacity integer, registered integer, my_unit_registered integer, needs_my_approval boolean,
    registration_open boolean
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
    v_today date := private.today_ist();
begin
    if not private.is_active_user() then
        raise exception 'Not signed in' using errcode = '42501';
    end if;
    if p_when not in ('upcoming', 'past', 'all') then
        raise exception 'Choose upcoming, past or all.' using errcode = '22023';
    end if;
    return query
    select e.id, e.event_code, e.title, e.kind, e.level, e.status, e.venue, e.starts_on, e.ends_on,
           d.name, s.name, e.open_to, e.capacity,
           (select count(*)::integer from public.event_registrations as r
            where r.event_id = e.id and r.status = 'registered'),
           (select count(*)::integer from public.event_registrations as r
            join public.units as u on u.id = r.unit_id
            where r.event_id = e.id and r.status = 'registered'
              and private.has_permission_over('events.register', u.organisation_id, u.district_id,
                                              u.school_id, u.id)),
           e.status = 'submitted' and private.can_approve_event(e),
           private.event_registration_open(e)
    from public.events as e
    left join public.districts as d on d.id = e.district_id
    left join public.schools as s on s.id = e.school_id
    where private.can_see_event(e)
      and (p_when = 'all'
           or (p_when = 'upcoming' and e.ends_on >= v_today)
           or (p_when = 'past' and e.ends_on < v_today))
    order by case when p_when = 'past' then null else e.starts_on end,
             case when p_when = 'past' then e.starts_on end desc;
end;
$$;

create function public.event_detail(p_event_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
    v_event public.events := private.load_event(p_event_id);
    v_run boolean := private.can_run_event(v_event);
    v_manage boolean := private.event_covers('events.manage', v_event);
    v_approve boolean := private.can_approve_event(v_event);
    v_today date := private.today_ist();
begin
    return to_jsonb(v_event) - 'reminder_sent_at'
        || jsonb_build_object(
            'district_name', (select d.name from public.districts as d where d.id = v_event.district_id),
            'school_name', (select s.name from public.schools as s where s.id = v_event.school_id),
            'head_name', (select p.display_name from public.profiles as p where p.id = v_event.head_user_id),
            'created_by_name', (select p.display_name from public.profiles as p where p.id = v_event.created_by),
            'decided_by_name', (select p.display_name from public.profiles as p where p.id = v_event.decided_by),
            'registered', (select count(*) from public.event_registrations as r
                           where r.event_id = v_event.id and r.status = 'registered'),
            'registration_open', private.event_registration_open(v_event),
            'today', v_today,
            'geofence_mode', (select p.geofence_mode from private.attendance_policy(v_event.organisation_id) as p),
            'can', jsonb_build_object(
                'edit', v_manage and v_event.status in ('draft', 'rejected'),
                'submit', v_manage and v_event.status in ('draft', 'rejected'),
                'decide', v_approve and v_event.status = 'submitted',
                'cancel', (v_manage or v_approve) and v_event.status in ('draft', 'submitted', 'approved', 'rejected'),
                'manage_staff', v_manage and v_event.status not in ('cancelled', 'completed'),
                'edit_programme', v_run and v_event.status not in ('cancelled', 'completed'),
                'take_roll', v_run and v_event.status = 'approved'
                             and v_today between v_event.starts_on and v_event.ends_on,
                'report', v_run and v_event.status = 'approved' and v_today >= v_event.starts_on,
                'register', private.event_registration_open(v_event) and exists (
                    select 1 from public.user_assignments as a
                    join public.role_permissions as rp on rp.role_id = a.role_id
                    join public.permissions as pm on pm.id = rp.permission_id
                    where a.user_id = auth.uid() and pm.code = 'events.register'
                      and a.organisation_id = v_event.organisation_id
                      and (v_event.district_id is null or a.district_id is null or a.district_id = v_event.district_id)
                      and (v_event.school_id is null or a.school_id is null or a.school_id = v_event.school_id)),
                'see_participants', v_run),
            'staff', (select coalesce(jsonb_agg(jsonb_build_object(
                          'user_id', st.user_id, 'name', coalesce(p.display_name, 'User'), 'duty', st.duty)
                          order by p.display_name), '[]'::jsonb)
                      from public.event_staff as st left join public.profiles as p on p.id = st.user_id
                      where st.event_id = v_event.id),
            'schedule', (select coalesce(jsonb_agg(jsonb_build_object(
                             'id', i.id, 'day', i.day, 'starts_at', i.starts_at, 'ends_at', i.ends_at,
                             'title', i.title, 'details', i.details)
                             order by i.day, i.starts_at nulls first, i.title), '[]'::jsonb)
                         from public.event_schedule_items as i where i.event_id = v_event.id),
            'days', case when v_run then (
                select coalesce(jsonb_agg(jsonb_build_object(
                           'date', day::date,
                           'present', (select count(*) from public.event_attendance as a
                                       where a.event_id = v_event.id and a.attendance_date = day::date
                                         and a.status = 'present'),
                           'absent', (select count(*) from public.event_attendance as a
                                      where a.event_id = v_event.id and a.attendance_date = day::date
                                        and a.status = 'absent'),
                           'flagged', (select count(*) from public.event_roll_calls as c
                                       where c.event_id = v_event.id and c.roll_date = day::date
                                         and not c.blocked
                                         and (c.geofence_result in ('outside', 'no_location')
                                              or c.location_mocked is true)))
                           order by day), '[]'::jsonb)
                from generate_series(v_event.starts_on, least(v_event.ends_on, v_today), interval '1 day') as day)
            else '[]'::jsonb end
        );
end;
$$;

/** Registered members: all of them for those running the event, otherwise only members the caller can see. */
create function public.event_participants(p_event_id uuid)
returns table (member_id uuid, member_code text, full_name text, unit_name text, school_name text,
               district_name text, registered_at timestamptz, days_present integer)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
    v_event public.events := private.load_event(p_event_id);
    v_all boolean := private.can_run_event(v_event);
begin
    return query
    select m.id, m.member_code, m.full_name, u.name, s.name, d.name, r.registered_at,
           (select count(*)::integer from public.event_attendance as a
            where a.event_id = r.event_id and a.member_id = m.id and a.status = 'present')
    from public.event_registrations as r
    join public.members as m on m.id = r.member_id
    join public.units as u on u.id = r.unit_id
    join public.schools as s on s.id = u.school_id
    join public.districts as d on d.id = u.district_id
    where r.event_id = v_event.id and r.status = 'registered'
      and (v_all or private.can_see_member(m.id, 'members.read'))
    order by d.name, s.name, u.name, m.full_name;
end;
$$;

-- ---------------------------------------------------------------------------
-- 10. "Camp/event approaching" reminders (daily)
-- ---------------------------------------------------------------------------

create function private.send_event_reminders(p_today date default (now() at time zone 'Asia/Kolkata')::date)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_event public.events;
    v_users uuid[];
    v_count integer := 0;
begin
    for v_event in
        select * from public.events
        where status = 'approved' and reminder_sent_at is null
          and starts_on between p_today and p_today + 3
        for update
    loop
        select array_agg(distinct u) into v_users
        from (
            select s.user_id as u from public.event_staff as s where s.event_id = v_event.id
            union select v_event.head_user_id
            union
            select l
            from public.event_registrations as r
            join public.units as un on un.id = r.unit_id
            cross join lateral private.users_with_permission_over(
                'events.register', un.organisation_id, un.district_id, un.school_id, un.id) as l
            where r.event_id = v_event.id and r.status = 'registered'
        ) as everyone;

        insert into public.notifications (organisation_id, user_id, kind, title, body, link, entity_type, entity_id)
        select distinct v_event.organisation_id, u, 'event', left('Coming up: ' || v_event.title, 120),
               left(v_event.title || ' starts ' || to_char(v_event.starts_on, 'FMDD Mon YYYY') || ' at '
                    || v_event.venue || '.' || coalesce(' Bring: ' || v_event.requirements, ''), 500),
               '/events/' || v_event.id::text, 'event', v_event.id
        from unnest(v_users) as u where u is not null;

        update public.events set reminder_sent_at = now() where id = v_event.id;
        v_count := v_count + 1;
    end loop;
    return v_count;
end;
$$;

revoke all on function private.send_event_reminders(date) from public, anon, authenticated;

select cron.schedule('event-reminders', '45 2 * * *', $$select private.send_event_reminders()$$);

-- ---------------------------------------------------------------------------
-- 11. Audit log names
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
        when 'attendance_session' then
            (select u.name || ', ' || to_char(s.session_date, 'FMDD Mon YYYY')
             from public.attendance_sessions as s join public.units as u on u.id = s.unit_id
             where s.id = p_entity_id)
        when 'attendance_record' then
            (select m.full_name || ', ' || to_char(s.session_date, 'FMDD Mon YYYY')
             from public.attendance_records as r
             join public.attendance_sessions as s on s.id = r.session_id
             join public.members as m on m.id = r.member_id
             where r.id = p_entity_id)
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

-- ---------------------------------------------------------------------------
-- 12. Grants
-- ---------------------------------------------------------------------------

revoke all on function
    public.save_event(uuid, jsonb),
    public.submit_event(uuid),
    public.decide_event(uuid, boolean, text),
    public.cancel_event(uuid, text),
    public.event_staff_options(uuid, uuid, uuid),
    public.set_event_staff(uuid, uuid, text, boolean),
    public.save_event_schedule_item(uuid, uuid, date, time, time, text, text),
    public.delete_event_schedule_item(uuid),
    public.event_registration_candidates(uuid),
    public.register_event_members(uuid, uuid[]),
    public.withdraw_event_member(uuid, uuid),
    public.event_attendance_sheet(uuid, date),
    public.submit_event_attendance(uuid, date, jsonb, jsonb),
    public.correct_event_attendance(uuid, text, text),
    public.submit_event_report(uuid, text),
    public.list_events(text),
    public.event_detail(uuid),
    public.event_participants(uuid)
from public, anon;

grant execute on function
    public.save_event(uuid, jsonb),
    public.submit_event(uuid),
    public.decide_event(uuid, boolean, text),
    public.cancel_event(uuid, text),
    public.event_staff_options(uuid, uuid, uuid),
    public.set_event_staff(uuid, uuid, text, boolean),
    public.save_event_schedule_item(uuid, uuid, date, time, time, text, text),
    public.delete_event_schedule_item(uuid),
    public.event_registration_candidates(uuid),
    public.register_event_members(uuid, uuid[]),
    public.withdraw_event_member(uuid, uuid),
    public.event_attendance_sheet(uuid, date),
    public.submit_event_attendance(uuid, date, jsonb, jsonb),
    public.correct_event_attendance(uuid, text, text),
    public.submit_event_report(uuid, text),
    public.list_events(text),
    public.event_detail(uuid),
    public.event_participants(uuid)
to authenticated;
