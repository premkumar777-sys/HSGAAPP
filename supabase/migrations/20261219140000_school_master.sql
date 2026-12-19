-- School master (PRD §9), unit details and organisation management (PRD §8).
--
-- * Schools gain the PRD §9 profile fields, a pending/approved status and a
--   permanent HSGAUID issued on approval (PRD §37 step 9).
-- * Units gain a wing (Scouts / Guides).
-- * New permissions: districts.manage, schools.manage, schools.approve,
--   units.manage.
-- * All writes go through SECURITY DEFINER functions that check the
--   caller's permission at the exact scope and write an audit event with
--   old and new values in the same transaction (PRD §35). Clients still
--   have no INSERT/UPDATE grant on these tables.
--
-- Open questions for HSGA (see docs/data-model.md): HSGAUID format, and
-- which roles may approve schools (currently Super Admin and State
-- Officials).

-- ---------------------------------------------------------------------------
-- 1. Columns
-- ---------------------------------------------------------------------------

create sequence private.hsgauid_seq;

alter table public.schools
    add column status text not null default 'pending',
    add column hsgauid text unique,
    add column udise_code text,
    add column board text,
    add column address text,
    add column mandal text,
    add column pin_code text,
    add column latitude numeric(9, 6),
    add column longitude numeric(9, 6),
    add column attendance_radius_m integer,
    add column principal_name text,
    add column coordinator_name text,
    add column contact_phone text,
    add column contact_email text,
    add column mou_number text,
    add column mou_date date,
    add column approved_at timestamptz,
    add column approved_by uuid references auth.users (id) on delete set null,
    add column created_by uuid references auth.users (id) on delete set null,
    add column updated_at timestamptz not null default now(),
    add column updated_by uuid references auth.users (id) on delete set null,
    add constraint schools_status_valid check (status in ('pending', 'approved')),
    add constraint schools_approved_has_hsgauid
        check (status <> 'approved' or (hsgauid is not null and approved_at is not null)),
    add constraint schools_udise_format check (udise_code is null or udise_code ~ '^[0-9]{11}$'),
    add constraint schools_pin_format check (pin_code is null or pin_code ~ '^[1-9][0-9]{5}$'),
    add constraint schools_latitude_range check (latitude is null or latitude between -90 and 90),
    add constraint schools_longitude_range check (longitude is null or longitude between -180 and 180),
    add constraint schools_location_pair
        check ((latitude is null) = (longitude is null)),
    add constraint schools_radius_range
        check (attendance_radius_m is null or attendance_radius_m between 10 and 2000),
    add constraint schools_phone_format
        check (contact_phone is null or contact_phone ~ '^\+?[0-9 -]{7,15}$'),
    add constraint schools_email_format
        check (contact_email is null or contact_email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$');

comment on column public.schools.hsgauid is
    'Permanent HSGA school ID, issued once when the school is approved. Never changed or reused.';
comment on column public.schools.attendance_radius_m is
    'Approved attendance geofence radius in metres around latitude/longitude (PRD §11).';

alter table public.units
    add column wing text,
    add column created_by uuid references auth.users (id) on delete set null,
    add column updated_at timestamptz not null default now(),
    add column updated_by uuid references auth.users (id) on delete set null,
    add constraint units_wing_valid check (wing is null or wing in ('scouts', 'guides'));

alter table public.districts
    add column updated_at timestamptz not null default now();

-- ---------------------------------------------------------------------------
-- 2. Exact-scope permission check for writes
-- ---------------------------------------------------------------------------
-- private.has_permission lets a school-level user pass a district-level
-- check (so they can READ their district for context). For WRITES the
-- caller's assignment must cover the target: each level of the
-- assignment is either unset (covers everything below) or equal to the
-- target's id. A school coordinator therefore cannot create schools in
-- their district, but can edit their own school.

create function private.has_permission_over(
    p_permission_code text,
    p_organisation_id uuid,
    p_district_id uuid default null,
    p_school_id uuid default null,
    p_unit_id uuid default null
)
returns boolean
language sql
stable
security definer
set search_path = pg_catalog
as $$
    select private.is_active_user()
       and exists (
           select 1
           from public.user_assignments as assignment
           join public.role_permissions as role_permission
             on role_permission.role_id = assignment.role_id
           join public.permissions as permission
             on permission.id = role_permission.permission_id
           where assignment.user_id = auth.uid()
             and permission.code = p_permission_code
             and assignment.organisation_id = p_organisation_id
             and (assignment.district_id is null
                  or assignment.district_id = p_district_id)
             and (assignment.school_id is null
                  or assignment.school_id = p_school_id)
             and (assignment.unit_id is null
                  or assignment.unit_id = p_unit_id)
       );
$$;

revoke all on function private.has_permission_over(text, uuid, uuid, uuid, uuid)
    from public, anon;
grant execute on function private.has_permission_over(text, uuid, uuid, uuid, uuid)
    to authenticated;

-- ---------------------------------------------------------------------------
-- 3. Permissions and role mappings
-- ---------------------------------------------------------------------------

insert into public.permissions (code, description) values
    ('districts.manage', 'Create and edit districts'),
    ('schools.manage', 'Create and edit school profiles in the assigned scope'),
    ('schools.approve', 'Approve schools and issue their HSGAUID'),
    ('units.manage', 'Create and edit units in the assigned scope');

insert into public.role_permissions (role_id, permission_id)
select role.id, permission.id
from public.roles as role
join public.permissions as permission on (
       (role.code = 'super_admin')
    or (role.code = 'state_official'
        and permission.code in ('schools.manage', 'schools.approve', 'units.manage'))
    or (role.code = 'district_official'
        and permission.code in ('schools.manage', 'units.manage'))
    or (role.code = 'school_coordinator'
        and permission.code in ('schools.manage', 'units.manage'))
)
where permission.code in ('districts.manage', 'schools.manage', 'schools.approve', 'units.manage')
on conflict do nothing;

-- ---------------------------------------------------------------------------
-- 4. Helpers
-- ---------------------------------------------------------------------------

create function private.audit(
    p_organisation_id uuid,
    p_action text,
    p_entity_type text,
    p_entity_id uuid,
    p_details jsonb
)
returns void
language sql
security definer
set search_path = ''
as $$
    insert into public.audit_events (
        actor_user_id, organisation_id, action, entity_type, entity_id, details
    ) values (
        auth.uid(), p_organisation_id, p_action, p_entity_type, p_entity_id, p_details
    );
$$;

revoke all on function private.audit(uuid, text, text, uuid, jsonb)
    from public, anon, authenticated;

/** Keys of p_new whose values differ from p_old, as {old: {...}, new: {...}}. */
create function private.diff(p_old jsonb, p_new jsonb)
returns jsonb
language sql
immutable
set search_path = ''
as $$
    select jsonb_build_object(
        'old', coalesce(jsonb_object_agg(key, p_old -> key), '{}'::jsonb),
        'new', coalesce(jsonb_object_agg(key, value), '{}'::jsonb)
    )
    from jsonb_each(p_new)
    where p_old -> key is distinct from value;
$$;

revoke all on function private.diff(jsonb, jsonb) from public, anon, authenticated;

/** Empty or whitespace text becomes null. */
create function private.clean(p_value text)
returns text
language sql
immutable
set search_path = ''
as $$
    select nullif(btrim(p_value), '');
$$;

revoke all on function private.clean(text) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 5. Districts
-- ---------------------------------------------------------------------------

create function public.create_district(
    p_organisation_id uuid,
    p_name text,
    p_code text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_id uuid;
begin
    if not private.has_permission_over('districts.manage', p_organisation_id) then
        raise exception 'Not allowed to create districts' using errcode = '42501';
    end if;

    insert into public.districts (organisation_id, name, code)
    values (p_organisation_id, btrim(p_name), upper(btrim(p_code)))
    returning id into v_id;

    perform private.audit(p_organisation_id, 'district.created', 'district', v_id,
        jsonb_build_object('new', jsonb_build_object('name', btrim(p_name), 'code', upper(btrim(p_code)))));
    return v_id;
end;
$$;

create function public.update_district(p_district_id uuid, p_name text, p_code text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_row public.districts%rowtype;
    v_changes jsonb;
begin
    select * into v_row from public.districts where id = p_district_id;
    if v_row.id is null
       or not private.has_permission_over('districts.manage', v_row.organisation_id) then
        raise exception 'Not allowed to edit this district' using errcode = '42501';
    end if;

    v_changes := private.diff(
        jsonb_build_object('name', v_row.name, 'code', v_row.code),
        jsonb_build_object('name', btrim(p_name), 'code', upper(btrim(p_code)))
    );
    if v_changes -> 'new' = '{}'::jsonb then
        return;
    end if;

    update public.districts
    set name = btrim(p_name), code = upper(btrim(p_code)), updated_at = now()
    where id = p_district_id;

    perform private.audit(v_row.organisation_id, 'district.updated', 'district', p_district_id, v_changes);
end;
$$;

-- ---------------------------------------------------------------------------
-- 6. Schools
-- ---------------------------------------------------------------------------
-- Editable profile fields are passed as a JSON object; unknown keys are
-- ignored. Status, HSGAUID and approval columns are never editable here.

create function private.school_profile(p jsonb)
returns jsonb
language sql
immutable
set search_path = ''
as $$
    select jsonb_strip_nulls(jsonb_build_object(
        'name', private.clean(p ->> 'name'),
        'code', upper(private.clean(p ->> 'code')),
        'udise_code', private.clean(p ->> 'udise_code'),
        'board', private.clean(p ->> 'board'),
        'address', private.clean(p ->> 'address'),
        'mandal', private.clean(p ->> 'mandal'),
        'pin_code', private.clean(p ->> 'pin_code'),
        'latitude', (private.clean(p ->> 'latitude'))::numeric,
        'longitude', (private.clean(p ->> 'longitude'))::numeric,
        'attendance_radius_m', (private.clean(p ->> 'attendance_radius_m'))::integer,
        'principal_name', private.clean(p ->> 'principal_name'),
        'coordinator_name', private.clean(p ->> 'coordinator_name'),
        'contact_phone', private.clean(p ->> 'contact_phone'),
        'contact_email', lower(private.clean(p ->> 'contact_email')),
        'mou_number', private.clean(p ->> 'mou_number'),
        'mou_date', (private.clean(p ->> 'mou_date'))::date
    ));
$$;

revoke all on function private.school_profile(jsonb) from public, anon, authenticated;

create function public.create_school(
    p_organisation_id uuid,
    p_district_id uuid,
    p_profile jsonb
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_profile jsonb := private.school_profile(p_profile);
    v_id uuid;
begin
    if not private.has_permission_over('schools.manage', p_organisation_id, p_district_id) then
        raise exception 'Not allowed to add schools in this district' using errcode = '42501';
    end if;
    if v_profile ->> 'name' is null or v_profile ->> 'code' is null then
        raise exception 'School name and code are required' using errcode = '22023';
    end if;

    insert into public.schools (
        organisation_id, district_id, name, code, udise_code, board, address, mandal,
        pin_code, latitude, longitude, attendance_radius_m, principal_name,
        coordinator_name, contact_phone, contact_email, mou_number, mou_date,
        created_by, updated_by
    ) values (
        p_organisation_id, p_district_id, v_profile ->> 'name', v_profile ->> 'code',
        v_profile ->> 'udise_code', v_profile ->> 'board', v_profile ->> 'address',
        v_profile ->> 'mandal', v_profile ->> 'pin_code',
        (v_profile ->> 'latitude')::numeric, (v_profile ->> 'longitude')::numeric,
        (v_profile ->> 'attendance_radius_m')::integer, v_profile ->> 'principal_name',
        v_profile ->> 'coordinator_name', v_profile ->> 'contact_phone',
        v_profile ->> 'contact_email', v_profile ->> 'mou_number',
        (v_profile ->> 'mou_date')::date, auth.uid(), auth.uid()
    )
    returning id into v_id;

    perform private.audit(p_organisation_id, 'school.created', 'school', v_id,
        jsonb_build_object('new', v_profile || jsonb_build_object('district_id', p_district_id)));
    return v_id;
end;
$$;

create function public.update_school(p_school_id uuid, p_profile jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_row public.schools%rowtype;
    v_old jsonb;
    v_new jsonb;
    v_changes jsonb;
begin
    select * into v_row from public.schools where id = p_school_id;
    if v_row.id is null
       or not private.has_permission_over(
           'schools.manage', v_row.organisation_id, v_row.district_id, v_row.id) then
        raise exception 'Not allowed to edit this school' using errcode = '42501';
    end if;

    -- The full editable profile: a key that is missing or empty in the
    -- request clears that field (name and code cannot be cleared).
    v_new := private.school_profile(p_profile);
    if v_new ->> 'name' is null or v_new ->> 'code' is null then
        raise exception 'School name and code are required' using errcode = '22023';
    end if;
    v_old := jsonb_strip_nulls(jsonb_build_object(
        'name', v_row.name, 'code', v_row.code, 'udise_code', v_row.udise_code,
        'board', v_row.board, 'address', v_row.address, 'mandal', v_row.mandal,
        'pin_code', v_row.pin_code, 'latitude', v_row.latitude,
        'longitude', v_row.longitude, 'attendance_radius_m', v_row.attendance_radius_m,
        'principal_name', v_row.principal_name, 'coordinator_name', v_row.coordinator_name,
        'contact_phone', v_row.contact_phone, 'contact_email', v_row.contact_email,
        'mou_number', v_row.mou_number, 'mou_date', v_row.mou_date
    ));

    -- Include cleared fields (present before, absent now) as null.
    select v_new || coalesce(jsonb_object_agg(key, null), '{}'::jsonb)
    into v_new
    from jsonb_object_keys(v_old) as key
    where not v_new ? key;

    v_changes := private.diff(v_old, v_new);
    if v_changes -> 'new' = '{}'::jsonb then
        return;
    end if;

    update public.schools set
        name = v_new ->> 'name',
        code = v_new ->> 'code',
        udise_code = v_new ->> 'udise_code',
        board = v_new ->> 'board',
        address = v_new ->> 'address',
        mandal = v_new ->> 'mandal',
        pin_code = v_new ->> 'pin_code',
        latitude = (v_new ->> 'latitude')::numeric,
        longitude = (v_new ->> 'longitude')::numeric,
        attendance_radius_m = (v_new ->> 'attendance_radius_m')::integer,
        principal_name = v_new ->> 'principal_name',
        coordinator_name = v_new ->> 'coordinator_name',
        contact_phone = v_new ->> 'contact_phone',
        contact_email = v_new ->> 'contact_email',
        mou_number = v_new ->> 'mou_number',
        mou_date = (v_new ->> 'mou_date')::date,
        updated_at = now(),
        updated_by = auth.uid()
    where id = p_school_id;

    perform private.audit(v_row.organisation_id, 'school.updated', 'school', p_school_id, v_changes);
end;
$$;

-- HSGAUID format is a placeholder until HSGA confirms theirs:
-- HSGA-TG-S-000001, from a sequence that never reuses numbers.
create function public.approve_school(p_school_id uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_row public.schools%rowtype;
    v_hsgauid text;
begin
    select * into v_row from public.schools where id = p_school_id for update;
    if v_row.id is null
       or not private.has_permission_over(
           'schools.approve', v_row.organisation_id, v_row.district_id, v_row.id) then
        raise exception 'Not allowed to approve this school' using errcode = '42501';
    end if;
    if v_row.status = 'approved' then
        raise exception 'School is already approved' using errcode = '22023';
    end if;

    v_hsgauid := 'HSGA-TG-S-' || lpad(nextval('private.hsgauid_seq')::text, 6, '0');

    update public.schools set
        status = 'approved',
        hsgauid = v_hsgauid,
        approved_at = now(),
        approved_by = auth.uid(),
        updated_at = now(),
        updated_by = auth.uid()
    where id = p_school_id;

    perform private.audit(v_row.organisation_id, 'school.approved', 'school', p_school_id,
        jsonb_build_object(
            'old', jsonb_build_object('status', v_row.status),
            'new', jsonb_build_object('status', 'approved', 'hsgauid', v_hsgauid)));
    return v_hsgauid;
end;
$$;

-- ---------------------------------------------------------------------------
-- 7. Units
-- ---------------------------------------------------------------------------

create function public.create_unit(p_school_id uuid, p_name text, p_code text, p_wing text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_school public.schools%rowtype;
    v_id uuid;
begin
    select * into v_school from public.schools where id = p_school_id;
    if v_school.id is null
       or not private.has_permission_over(
           'units.manage', v_school.organisation_id, v_school.district_id, v_school.id) then
        raise exception 'Not allowed to add units to this school' using errcode = '42501';
    end if;

    insert into public.units (
        organisation_id, district_id, school_id, name, code, wing, created_by, updated_by
    ) values (
        v_school.organisation_id, v_school.district_id, v_school.id,
        btrim(p_name), upper(btrim(p_code)), private.clean(p_wing), auth.uid(), auth.uid()
    )
    returning id into v_id;

    perform private.audit(v_school.organisation_id, 'unit.created', 'unit', v_id,
        jsonb_build_object('new', jsonb_build_object(
            'school_id', v_school.id, 'name', btrim(p_name),
            'code', upper(btrim(p_code)), 'wing', private.clean(p_wing))));
    return v_id;
end;
$$;

create function public.update_unit(p_unit_id uuid, p_name text, p_code text, p_wing text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_row public.units%rowtype;
    v_changes jsonb;
begin
    select * into v_row from public.units where id = p_unit_id;
    if v_row.id is null
       or not private.has_permission_over(
           'units.manage', v_row.organisation_id, v_row.district_id, v_row.school_id, v_row.id) then
        raise exception 'Not allowed to edit this unit' using errcode = '42501';
    end if;

    v_changes := private.diff(
        jsonb_build_object('name', v_row.name, 'code', v_row.code, 'wing', v_row.wing),
        jsonb_build_object('name', btrim(p_name), 'code', upper(btrim(p_code)), 'wing', private.clean(p_wing))
    );
    if v_changes -> 'new' = '{}'::jsonb then
        return;
    end if;

    update public.units set
        name = btrim(p_name),
        code = upper(btrim(p_code)),
        wing = private.clean(p_wing),
        updated_at = now(),
        updated_by = auth.uid()
    where id = p_unit_id;

    perform private.audit(v_row.organisation_id, 'unit.updated', 'unit', p_unit_id, v_changes);
end;
$$;

-- ---------------------------------------------------------------------------
-- 8. Grants: signed-in users may call these; each checks its permission.
-- ---------------------------------------------------------------------------

revoke all on function public.create_district(uuid, text, text) from public, anon;
revoke all on function public.update_district(uuid, text, text) from public, anon;
revoke all on function public.create_school(uuid, uuid, jsonb) from public, anon;
revoke all on function public.update_school(uuid, jsonb) from public, anon;
revoke all on function public.approve_school(uuid) from public, anon;
revoke all on function public.create_unit(uuid, text, text, text) from public, anon;
revoke all on function public.update_unit(uuid, text, text, text) from public, anon;

grant execute on function public.create_district(uuid, text, text) to authenticated;
grant execute on function public.update_district(uuid, text, text) to authenticated;
grant execute on function public.create_school(uuid, uuid, jsonb) to authenticated;
grant execute on function public.update_school(uuid, jsonb) to authenticated;
grant execute on function public.approve_school(uuid) to authenticated;
grant execute on function public.create_unit(uuid, text, text, text) to authenticated;
grant execute on function public.update_unit(uuid, text, text, text) to authenticated;
