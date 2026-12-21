-- Camp roll without signal (PRD §30 camp attendance). Campsites often have no
-- mobile signal, so the app saves the roll on the phone and sends it when the
-- signal returns.
--
-- * The phone gives each roll its own id. A roll sent again (the answer was
--   lost on a weak signal) gets the first answer back and is not saved twice.
-- * The first roll to arrive wins. Marks for members someone else already
--   marked for that day are not used; the phone is told which ones, so staff
--   can correct them with a reason (the existing audited correction).
-- * Members withdrawn while the phone was offline are skipped the same way.
-- * The same checks as before apply when the roll arrives: who may take it,
--   the event's status and dates, and the location against the event site.
--   The location is the one read at the site when the roll was taken.
-- * taken_at is when the roll was taken, by the phone's clock. Organisers see
--   how many rolls for a day arrived more than 30 minutes after they were taken.

alter table public.event_roll_calls
    add column client_id uuid,
    add column taken_at timestamptz;

alter table public.event_roll_calls
    add constraint event_roll_calls_client_id_key unique (client_id);

comment on column public.event_roll_calls.client_id is
    'Id the phone gave this roll, so a roll sent again is recognised instead of saved twice.';
comment on column public.event_roll_calls.taken_at is
    'When the roll was taken, by the phone''s clock. Well before submitted_at means it was sent later (no signal).';

-- ---------------------------------------------------------------------------
-- 1. What a roll call saved, as the phone needs it
-- ---------------------------------------------------------------------------

/**
 * The answer for a roll call: its location check, the marks it saved, and the
 * members in p_records whose marks it did not save ("skipped": already marked
 * for the day by another roll, or no longer registered).
 */
create function private.event_roll_result(p_roll public.event_roll_calls, p_records jsonb)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
    select jsonb_build_object(
        'blocked', p_roll.blocked,
        'geofence_result', p_roll.geofence_result,
        'distance_m', p_roll.distance_m,
        'radius_m', p_roll.radius_m,
        'present', (select count(*) from public.event_attendance as a
                    where a.roll_call_id = p_roll.id and a.status = 'present'),
        'absent', (select count(*) from public.event_attendance as a
                   where a.roll_call_id = p_roll.id and a.status = 'absent'),
        'skipped', case when p_roll.blocked then '[]'::jsonb else (
            select coalesce(jsonb_agg(jsonb_build_object(
                       'member_id', (r.rec ->> 'member_id')::uuid,
                       'reason', case when a.id is null then 'not_registered' else 'already_marked' end,
                       'saved_status', a.status)
                       order by r.ord), '[]'::jsonb)
            from jsonb_array_elements(p_records) with ordinality as r (rec, ord)
            left join public.event_attendance as a
              on a.event_id = p_roll.event_id
             and a.member_id = (r.rec ->> 'member_id')::uuid
             and a.attendance_date = p_roll.roll_date
            where a.roll_call_id is distinct from p_roll.id) end);
$$;

revoke all on function private.event_roll_result(public.event_roll_calls, jsonb) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 2. Taking the roll: one implementation for both ways in
-- ---------------------------------------------------------------------------

/**
 * With p_client_id null (submit_event_attendance) it behaves as before: a
 * member already marked or not registered is an error. With p_client_id
 * (sync_event_roll) those members are skipped and reported back, and a roll
 * already received with that id returns its first answer.
 */
create function private.take_event_roll(p_event_id uuid, p_date date, p_records jsonb, p_location jsonb,
                                        p_client_id uuid, p_taken_at timestamptz)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_sync boolean := p_client_id is not null;
    v_event public.events;
    v_policy record;
    v_lat numeric;
    v_lon numeric;
    v_accuracy numeric;
    v_mocked boolean;
    v_device_time timestamptz;
    v_distance numeric;
    v_result text;
    v_roll public.event_roll_calls;
    v_count integer;
    v_counts jsonb;
    v_answer jsonb;
begin
    -- A roll sent again: its first answer, nothing saved twice. The lock makes
    -- two copies arriving together wait for each other.
    if v_sync then
        perform pg_advisory_xact_lock(hashtextextended('event_roll:' || p_client_id::text, 0));
        select * into v_roll from public.event_roll_calls where client_id = p_client_id;
        if v_roll.id is not null then
            if v_roll.submitted_by is distinct from auth.uid() or v_roll.event_id <> p_event_id
               or v_roll.roll_date <> p_date then
                raise exception 'This roll was already sent with different details.' using errcode = '22023';
            end if;
            return private.event_roll_result(v_roll, p_records) || jsonb_build_object('repeated', true);
        end if;
    end if;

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
    -- Sent later from a phone, these members are skipped and reported instead.
    if not v_sync then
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
                                         accuracy_m, location_mocked, radius_m, distance_m, geofence_result, blocked,
                                         client_id, taken_at)
    values (p_event_id, p_date, auth.uid(), v_device_time, v_lat, v_lon, v_accuracy, v_mocked, v_event.radius_m,
            v_distance, v_result, v_result in ('outside', 'no_location') and v_policy.geofence_mode = 'block',
            p_client_id, p_taken_at)
    returning * into v_roll;

    if v_roll.blocked then
        perform private.audit(v_event.organisation_id, 'event.roll_blocked', 'event', p_event_id,
            jsonb_build_object('date', p_date, 'geofence_result', v_result, 'distance_m', v_distance)
            || case when v_sync then jsonb_build_object('client_id', p_client_id, 'taken_at', p_taken_at)
                    else '{}'::jsonb end);
        if v_sync then
            return private.event_roll_result(v_roll, p_records) || jsonb_build_object('repeated', false);
        end if;
        return jsonb_build_object('blocked', true, 'geofence_result', v_result,
                                  'distance_m', v_distance, 'radius_m', v_event.radius_m);
    end if;

    if v_sync then
        insert into public.event_attendance (event_id, member_id, attendance_date, status, roll_call_id)
        select p_event_id, (r ->> 'member_id')::uuid, p_date, r ->> 'status', v_roll.id
        from jsonb_array_elements(p_records) as r
        where exists (select 1 from public.event_registrations as g
                      where g.event_id = p_event_id and g.member_id = (r ->> 'member_id')::uuid
                        and g.status = 'registered')
        on conflict (event_id, member_id, attendance_date) do nothing;

        v_answer := private.event_roll_result(v_roll, p_records);
        perform private.audit(v_event.organisation_id, 'event.roll_submitted', 'event', p_event_id,
            jsonb_build_object('present', v_answer -> 'present', 'absent', v_answer -> 'absent',
                               'skipped', jsonb_array_length(v_answer -> 'skipped'),
                               'date', p_date, 'geofence_result', v_result, 'distance_m', v_distance,
                               'client_id', p_client_id, 'taken_at', p_taken_at));
        return v_answer || jsonb_build_object('repeated', false);
    end if;

    insert into public.event_attendance (event_id, member_id, attendance_date, status, roll_call_id)
    select p_event_id, (r ->> 'member_id')::uuid, p_date, r ->> 'status', v_roll.id
    from jsonb_array_elements(p_records) as r;

    select jsonb_build_object('present', count(*) filter (where status = 'present'),
                              'absent', count(*) filter (where status = 'absent'))
    into v_counts
    from public.event_attendance where roll_call_id = v_roll.id;

    perform private.audit(v_event.organisation_id, 'event.roll_submitted', 'event', p_event_id,
        v_counts || jsonb_build_object('date', p_date, 'geofence_result', v_result, 'distance_m', v_distance));
    return v_counts || jsonb_build_object('blocked', false, 'geofence_result', v_result,
                                          'distance_m', v_distance, 'radius_m', v_event.radius_m);
end;
$$;

revoke all on function private.take_event_roll(uuid, date, jsonb, jsonb, uuid, timestamptz)
    from public, anon, authenticated;

/**
 * Camp roll for one day, taken and sent at once. p_records:
 * [{"member_id", "status": "present"|"absent"}] for registered members not
 * yet marked that day. p_location as in submit_attendance. Returns
 * {"blocked", "geofence_result", "distance_m", "radius_m", "present",
 * "absent"}. A blocked attempt is recorded, not raised.
 */
create or replace function public.submit_event_attendance(p_event_id uuid, p_date date, p_records jsonb,
                                                          p_location jsonb)
returns jsonb
language sql
security definer
set search_path = ''
as $$
    select private.take_event_roll(p_event_id, p_date, p_records, p_location, null, null);
$$;

/**
 * A camp roll the phone saved, sent now or later. p_client_id is the phone's
 * id for this roll; sending it again returns the first answer ("repeated":
 * true). p_taken_at is when it was taken, by the phone's clock. Returns as
 * submit_event_attendance plus "skipped": [{"member_id", "reason":
 * "already_marked"|"not_registered", "saved_status"}] and "repeated".
 */
create function public.sync_event_roll(p_client_id uuid, p_event_id uuid, p_date date, p_records jsonb,
                                       p_location jsonb, p_taken_at timestamptz)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
begin
    if p_client_id is null then
        raise exception 'This roll has no id. Update the app and take it again.' using errcode = '22023';
    end if;
    return private.take_event_roll(p_event_id, p_date, p_records, coalesce(p_location, '{}'::jsonb),
                                   p_client_id, p_taken_at);
end;
$$;

revoke all on function public.sync_event_roll(uuid, uuid, date, jsonb, jsonb, timestamptz) from public, anon;
grant execute on function public.sync_event_roll(uuid, uuid, date, jsonb, jsonb, timestamptz) to authenticated;

-- ---------------------------------------------------------------------------
-- 3. event_detail: rolls for a day that were sent later
-- ---------------------------------------------------------------------------

create or replace function public.event_detail(p_event_id uuid)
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
                'see_participants', v_run,
                'see_documents', private.can_on_document_owner('documents.read', 'event', v_event.id),
                'add_documents', private.can_on_document_owner('documents.manage', 'event', v_event.id)),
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
                                              or c.location_mocked is true)),
                           'sent_later', (select count(*) from public.event_roll_calls as c
                                          where c.event_id = v_event.id and c.roll_date = day::date
                                            and not c.blocked
                                            and c.submitted_at - c.taken_at > interval '30 minutes'))
                           order by day), '[]'::jsonb)
                from generate_series(v_event.starts_on, least(v_event.ends_on, v_today), interval '1 day') as day)
            else '[]'::jsonb end
        );
end;
$$;
