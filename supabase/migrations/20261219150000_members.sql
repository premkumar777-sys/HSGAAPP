-- Member / Student master (PRD §10).
--
-- * public.members: identity, education and programme fields. Every member
--   belongs to one unit, and receives a permanent HSGA Member ID when
--   registered (PRD §37 step 11).
-- * public.member_contacts: parent/guardian, emergency contact and address,
--   kept apart because PRD §29 restricts them. No client can select this
--   table; it is read through get_member_contacts, which records an access
--   audit event every time (PRD §29 "access audit for sensitive records").
-- * Consent: members are mostly minors (DPDP Act 2023). Registration needs
--   a recorded consent: from the guardian under 18, from the member at 18+.
-- * All writes go through audited functions; members can read their own
--   record. Member app sign-ins are created by the create-member-login Edge
--   Function, which calls link_member_account (service role only).
--
-- Open questions for HSGA (docs/data-model.md): Member ID format, how
-- consent is evidenced, required fields, whether registration needs
-- approval, and validity/renewal rules.

-- ---------------------------------------------------------------------------
-- 1. Tables
-- ---------------------------------------------------------------------------

create sequence private.member_code_seq;

create table public.members (
    id uuid primary key default gen_random_uuid(),
    organisation_id uuid not null,
    district_id uuid not null,
    school_id uuid not null,
    unit_id uuid not null,
    member_code text not null unique,
    full_name text not null,
    gender text not null,
    date_of_birth date not null,
    class_name text,
    section text,
    academic_year text,
    joined_on date not null default current_date,
    valid_until date,
    status text not null default 'active',
    consent_given_by text not null,
    consent_recorded_at timestamptz not null default now(),
    consent_recorded_by uuid references auth.users (id) on delete set null,
    user_id uuid unique references auth.users (id) on delete set null,
    created_at timestamptz not null default now(),
    created_by uuid references auth.users (id) on delete set null,
    updated_at timestamptz not null default now(),
    updated_by uuid references auth.users (id) on delete set null,
    constraint members_unit_in_school
        foreign key (organisation_id, district_id, school_id, unit_id)
        references public.units (organisation_id, district_id, school_id, id)
        on delete restrict,
    constraint members_full_name_valid check (length(btrim(full_name)) between 2 and 100),
    constraint members_gender_valid check (gender in ('male', 'female', 'other')),
    constraint members_date_of_birth_valid check (date_of_birth >= date '1940-01-01'),
    constraint members_academic_year_format
        check (academic_year is null or academic_year ~ '^[0-9]{4}-[0-9]{2}$'),
    constraint members_status_valid check (status in ('active', 'inactive')),
    constraint members_consent_given_by_valid check (consent_given_by in ('guardian', 'self')),
    constraint members_validity_after_joining
        check (valid_until is null or valid_until >= joined_on)
);

create index members_unit_id_idx on public.members (unit_id);
create index members_school_id_idx on public.members (school_id);
create index members_district_id_idx on public.members (district_id);

comment on column public.members.member_code is
    'HSGA Member ID: permanent, issued at registration, never changed or reused. Also the member''s sign-in ID.';

create table public.member_contacts (
    member_id uuid primary key references public.members (id) on delete cascade,
    guardian_name text,
    guardian_relationship text,
    guardian_phone text,
    emergency_contact_name text,
    emergency_contact_phone text,
    address text,
    updated_at timestamptz not null default now(),
    updated_by uuid references auth.users (id) on delete set null,
    constraint member_contacts_guardian_phone_format
        check (guardian_phone is null or guardian_phone ~ '^\+?[0-9 -]{7,15}$'),
    constraint member_contacts_emergency_phone_format
        check (emergency_contact_phone is null or emergency_contact_phone ~ '^\+?[0-9 -]{7,15}$')
);

-- ---------------------------------------------------------------------------
-- 2. Permissions
-- ---------------------------------------------------------------------------

insert into public.permissions (code, description) values
    ('members.read', 'View member records in the assigned scope'),
    ('members.manage', 'Register and edit members, and create member app sign-ins'),
    ('members.contacts.read', 'View guardian, emergency contact and address details (audited)');

insert into public.role_permissions (role_id, permission_id)
select role.id, permission.id
from public.roles as role
join public.permissions as permission on (
       (permission.code = 'members.read'
        and role.code in ('super_admin', 'state_official', 'district_official',
                          'school_coordinator', 'scout_master', 'guide_captain'))
    or (permission.code in ('members.manage', 'members.contacts.read')
        and role.code in ('super_admin', 'district_official',
                          'school_coordinator', 'scout_master', 'guide_captain'))
)
on conflict do nothing;

-- ---------------------------------------------------------------------------
-- 3. Row-level security
-- ---------------------------------------------------------------------------

alter table public.members enable row level security;
alter table public.member_contacts enable row level security;

revoke all on public.members from anon, authenticated;
revoke all on public.member_contacts from anon, authenticated;
grant select on public.members to authenticated;
-- member_contacts: no grants at all. Read through get_member_contacts.

create policy members_select_in_scope_or_self
    on public.members
    for select
    to authenticated
    using (
        user_id = (select auth.uid())
        or private.has_permission_over(
            'members.read', organisation_id, district_id, school_id, unit_id)
    );

-- ---------------------------------------------------------------------------
-- 4. Helpers
-- ---------------------------------------------------------------------------

/** Normalised core member fields from a JSON object; unknown keys ignored. */
create function private.member_core(p jsonb)
returns jsonb
language sql
immutable
set search_path = ''
as $$
    select jsonb_strip_nulls(jsonb_build_object(
        'full_name', private.clean(p ->> 'full_name'),
        'gender', private.clean(p ->> 'gender'),
        'date_of_birth', (private.clean(p ->> 'date_of_birth'))::date,
        'class_name', private.clean(p ->> 'class_name'),
        'section', upper(private.clean(p ->> 'section')),
        'academic_year', private.clean(p ->> 'academic_year'),
        'joined_on', (private.clean(p ->> 'joined_on'))::date,
        'valid_until', (private.clean(p ->> 'valid_until'))::date
    ));
$$;

revoke all on function private.member_core(jsonb) from public, anon, authenticated;

create function private.member_contacts_clean(p jsonb)
returns jsonb
language sql
immutable
set search_path = ''
as $$
    select jsonb_build_object(
        'guardian_name', private.clean(p ->> 'guardian_name'),
        'guardian_relationship', private.clean(p ->> 'guardian_relationship'),
        'guardian_phone', private.clean(p ->> 'guardian_phone'),
        'emergency_contact_name', private.clean(p ->> 'emergency_contact_name'),
        'emergency_contact_phone', private.clean(p ->> 'emergency_contact_phone'),
        'address', private.clean(p ->> 'address')
    );
$$;

revoke all on function private.member_contacts_clean(jsonb) from public, anon, authenticated;

/** Raises unless the date of birth is in the past and not before 1940. */
create function private.check_date_of_birth(p_date date)
returns void
language plpgsql
stable
set search_path = ''
as $$
begin
    if p_date is null or p_date > current_date then
        raise exception 'Date of birth must be in the past' using errcode = '22023';
    end if;
end;
$$;

revoke all on function private.check_date_of_birth(date) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 5. Register a member
-- ---------------------------------------------------------------------------

create function public.create_member(
    p_unit_id uuid,
    p_details jsonb,
    p_contacts jsonb,
    p_consent_confirmed boolean
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_unit public.units%rowtype;
    v_core jsonb := private.member_core(p_details);
    v_contacts jsonb := private.member_contacts_clean(p_contacts);
    v_dob date := (v_core ->> 'date_of_birth')::date;
    v_consent_by text;
    v_code text;
    v_id uuid;
begin
    select * into v_unit from public.units where id = p_unit_id;
    if v_unit.id is null
       or not private.has_permission_over(
           'members.manage', v_unit.organisation_id, v_unit.district_id, v_unit.school_id, v_unit.id) then
        raise exception 'Not allowed to register members in this unit' using errcode = '42501';
    end if;

    if v_core ->> 'full_name' is null or v_core ->> 'gender' is null or v_dob is null then
        raise exception 'Name, gender and date of birth are required' using errcode = '22023';
    end if;
    perform private.check_date_of_birth(v_dob);

    v_consent_by := case when v_dob > current_date - interval '18 years' then 'guardian' else 'self' end;
    if p_consent_confirmed is not true then
        raise exception 'Record the % consent before registering', v_consent_by using errcode = '22023';
    end if;
    if v_consent_by = 'guardian'
       and (v_contacts ->> 'guardian_name' is null or v_contacts ->> 'guardian_phone' is null) then
        raise exception 'Guardian name and phone are required for members under 18' using errcode = '22023';
    end if;

    -- Placeholder format until HSGA confirms theirs: HSGA-TG-M-000001.
    v_code := 'HSGA-TG-M-' || lpad(nextval('private.member_code_seq')::text, 6, '0');

    insert into public.members (
        organisation_id, district_id, school_id, unit_id, member_code,
        full_name, gender, date_of_birth, class_name, section, academic_year,
        joined_on, valid_until, consent_given_by, consent_recorded_by,
        created_by, updated_by
    ) values (
        v_unit.organisation_id, v_unit.district_id, v_unit.school_id, v_unit.id, v_code,
        v_core ->> 'full_name', v_core ->> 'gender', v_dob, v_core ->> 'class_name',
        v_core ->> 'section', v_core ->> 'academic_year',
        coalesce((v_core ->> 'joined_on')::date, current_date),
        (v_core ->> 'valid_until')::date, v_consent_by, auth.uid(),
        auth.uid(), auth.uid()
    )
    returning id into v_id;

    insert into public.member_contacts (
        member_id, guardian_name, guardian_relationship, guardian_phone,
        emergency_contact_name, emergency_contact_phone, address, updated_by
    ) values (
        v_id, v_contacts ->> 'guardian_name', v_contacts ->> 'guardian_relationship',
        v_contacts ->> 'guardian_phone', v_contacts ->> 'emergency_contact_name',
        v_contacts ->> 'emergency_contact_phone', v_contacts ->> 'address', auth.uid()
    );

    -- Contact details are not copied into the audit trail (PRD §29).
    perform private.audit(v_unit.organisation_id, 'member.registered', 'member', v_id,
        jsonb_build_object('new', v_core || jsonb_build_object(
            'member_code', v_code, 'unit_id', v_unit.id, 'consent_given_by', v_consent_by)));
    return v_id;
end;
$$;

-- ---------------------------------------------------------------------------
-- 6. Edit, transfer and deactivate
-- ---------------------------------------------------------------------------
-- p_details is the full editable record: a missing or empty optional field
-- is cleared. It may also carry unit_id (transfer; the caller must manage
-- both units) and status ('active' / 'inactive').

create function public.update_member(p_member_id uuid, p_details jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_row public.members%rowtype;
    v_new_unit public.units%rowtype;
    v_core jsonb := private.member_core(p_details);
    v_status text := coalesce(private.clean(p_details ->> 'status'), 'active');
    v_unit_id uuid := coalesce((private.clean(p_details ->> 'unit_id'))::uuid, null);
    v_old jsonb;
    v_new jsonb;
    v_changes jsonb;
    v_action text := 'member.updated';
begin
    select * into v_row from public.members where id = p_member_id for update;
    if v_row.id is null
       or not private.has_permission_over(
           'members.manage', v_row.organisation_id, v_row.district_id, v_row.school_id, v_row.unit_id) then
        raise exception 'Not allowed to edit this member' using errcode = '42501';
    end if;

    v_unit_id := coalesce(v_unit_id, v_row.unit_id);
    if v_unit_id <> v_row.unit_id then
        select * into v_new_unit from public.units where id = v_unit_id;
        if v_new_unit.id is null
           or v_new_unit.organisation_id <> v_row.organisation_id
           or not private.has_permission_over(
               'members.manage', v_new_unit.organisation_id, v_new_unit.district_id,
               v_new_unit.school_id, v_new_unit.id) then
            raise exception 'Not allowed to transfer this member to that unit' using errcode = '42501';
        end if;
        v_action := 'member.transferred';
    else
        select * into v_new_unit from public.units where id = v_row.unit_id;
    end if;

    if v_core ->> 'full_name' is null or v_core ->> 'gender' is null or v_core ->> 'date_of_birth' is null then
        raise exception 'Name, gender and date of birth are required' using errcode = '22023';
    end if;
    perform private.check_date_of_birth((v_core ->> 'date_of_birth')::date);

    v_new := v_core
        || jsonb_build_object('joined_on', coalesce(v_core ->> 'joined_on', v_row.joined_on::text))
        || jsonb_build_object('unit_id', v_unit_id, 'status', v_status);
    v_old := jsonb_strip_nulls(jsonb_build_object(
        'full_name', v_row.full_name, 'gender', v_row.gender,
        'date_of_birth', v_row.date_of_birth, 'class_name', v_row.class_name,
        'section', v_row.section, 'academic_year', v_row.academic_year,
        'joined_on', v_row.joined_on, 'valid_until', v_row.valid_until,
        'unit_id', v_row.unit_id, 'status', v_row.status));

    select v_new || coalesce(jsonb_object_agg(key, null), '{}'::jsonb)
    into v_new
    from jsonb_object_keys(v_old) as key
    where not v_new ? key;

    v_changes := private.diff(v_old, v_new);
    if v_changes -> 'new' = '{}'::jsonb then
        return;
    end if;

    update public.members set
        organisation_id = v_new_unit.organisation_id,
        district_id = v_new_unit.district_id,
        school_id = v_new_unit.school_id,
        unit_id = v_new_unit.id,
        full_name = v_new ->> 'full_name',
        gender = v_new ->> 'gender',
        date_of_birth = (v_new ->> 'date_of_birth')::date,
        class_name = v_new ->> 'class_name',
        section = v_new ->> 'section',
        academic_year = v_new ->> 'academic_year',
        joined_on = (v_new ->> 'joined_on')::date,
        valid_until = (v_new ->> 'valid_until')::date,
        status = v_new ->> 'status',
        updated_at = now(),
        updated_by = auth.uid()
    where id = p_member_id;

    -- A member with an app sign-in follows their unit.
    if v_action = 'member.transferred' and v_row.user_id is not null then
        update public.user_assignments as assignment
        set district_id = v_new_unit.district_id,
            school_id = v_new_unit.school_id,
            unit_id = v_new_unit.id
        from public.roles as role
        where assignment.user_id = v_row.user_id
          and assignment.role_id = role.id
          and role.code = 'member';
    end if;

    perform private.audit(v_row.organisation_id, v_action, 'member', p_member_id, v_changes);
end;
$$;

-- ---------------------------------------------------------------------------
-- 7. Restricted contact details
-- ---------------------------------------------------------------------------

create function public.get_member_contacts(p_member_id uuid)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
    v_row public.members%rowtype;
    v_contacts jsonb;
begin
    select * into v_row from public.members where id = p_member_id;
    if v_row.id is null
       or not private.has_permission_over(
           'members.contacts.read', v_row.organisation_id, v_row.district_id, v_row.school_id, v_row.unit_id) then
        raise exception 'Not allowed to view this member''s contact details' using errcode = '42501';
    end if;

    select jsonb_build_object(
        'guardian_name', c.guardian_name,
        'guardian_relationship', c.guardian_relationship,
        'guardian_phone', c.guardian_phone,
        'emergency_contact_name', c.emergency_contact_name,
        'emergency_contact_phone', c.emergency_contact_phone,
        'address', c.address)
    into v_contacts
    from public.member_contacts as c
    where c.member_id = p_member_id;

    perform private.audit(v_row.organisation_id, 'member_contacts.viewed', 'member', p_member_id, '{}'::jsonb);
    return coalesce(v_contacts, private.member_contacts_clean('{}'::jsonb));
end;
$$;

create function public.update_member_contacts(p_member_id uuid, p_contacts jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_row public.members%rowtype;
    v_new jsonb := private.member_contacts_clean(p_contacts);
    v_old jsonb;
    v_changed text[];
begin
    select * into v_row from public.members where id = p_member_id;
    if v_row.id is null
       or not private.has_permission_over(
           'members.manage', v_row.organisation_id, v_row.district_id, v_row.school_id, v_row.unit_id) then
        raise exception 'Not allowed to edit this member''s contact details' using errcode = '42501';
    end if;
    if v_row.consent_given_by = 'guardian'
       and (v_new ->> 'guardian_name' is null or v_new ->> 'guardian_phone' is null) then
        raise exception 'Guardian name and phone are required for members under 18' using errcode = '22023';
    end if;

    select to_jsonb(c) - 'member_id' - 'updated_at' - 'updated_by' into v_old
    from public.member_contacts as c where c.member_id = p_member_id;

    select coalesce(array_agg(key order by key), '{}') into v_changed
    from jsonb_each(v_new)
    where coalesce(v_old, '{}'::jsonb) -> key is distinct from value;
    if cardinality(v_changed) = 0 then
        return;
    end if;

    insert into public.member_contacts (
        member_id, guardian_name, guardian_relationship, guardian_phone,
        emergency_contact_name, emergency_contact_phone, address, updated_at, updated_by
    ) values (
        p_member_id, v_new ->> 'guardian_name', v_new ->> 'guardian_relationship',
        v_new ->> 'guardian_phone', v_new ->> 'emergency_contact_name',
        v_new ->> 'emergency_contact_phone', v_new ->> 'address', now(), auth.uid()
    )
    on conflict (member_id) do update set
        guardian_name = excluded.guardian_name,
        guardian_relationship = excluded.guardian_relationship,
        guardian_phone = excluded.guardian_phone,
        emergency_contact_name = excluded.emergency_contact_name,
        emergency_contact_phone = excluded.emergency_contact_phone,
        address = excluded.address,
        updated_at = excluded.updated_at,
        updated_by = excluded.updated_by;

    -- Which fields changed, never their values (PRD §29).
    perform private.audit(v_row.organisation_id, 'member_contacts.updated', 'member', p_member_id,
        jsonb_build_object('changed_fields', to_jsonb(v_changed)));
end;
$$;

-- ---------------------------------------------------------------------------
-- 8. Member app sign-in
-- ---------------------------------------------------------------------------

/** Called by the Edge Function AS THE CALLER: checks permission, returns what it needs. */
create function public.member_login_target(p_member_id uuid)
returns table (member_code text, full_name text, organisation_id uuid, has_login boolean)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
    v_row public.members%rowtype;
begin
    select * into v_row from public.members where id = p_member_id;
    if v_row.id is null
       or not private.has_permission_over(
           'members.manage', v_row.organisation_id, v_row.district_id, v_row.school_id, v_row.unit_id) then
        raise exception 'Not allowed to create a sign-in for this member' using errcode = '42501';
    end if;
    return query select v_row.member_code, v_row.full_name, v_row.organisation_id, v_row.user_id is not null;
end;
$$;

/**
 * Service role only (Edge Function, after creating the Auth user): links the
 * account to the member, gives it the member role at the member's unit and
 * audits it as the administrator who asked. One transaction.
 */
create function public.link_member_account(p_member_id uuid, p_user_id uuid, p_actor_user_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_row public.members%rowtype;
begin
    select * into v_row from public.members where id = p_member_id for update;
    if v_row.id is null then
        raise exception 'Member not found' using errcode = '22023';
    end if;
    if v_row.user_id is not null then
        raise exception 'This member already has a sign-in' using errcode = '23505';
    end if;

    update public.members set user_id = p_user_id, updated_at = now(), updated_by = p_actor_user_id
    where id = p_member_id;

    update public.profiles set display_name = v_row.full_name, must_change_password = true
    where id = p_user_id;

    insert into public.user_assignments (user_id, role_id, organisation_id, district_id, school_id, unit_id)
    select p_user_id, role.id, v_row.organisation_id, v_row.district_id, v_row.school_id, v_row.unit_id
    from public.roles as role where role.code = 'member';

    insert into public.audit_events (actor_user_id, organisation_id, action, entity_type, entity_id, details)
    values (p_actor_user_id, v_row.organisation_id, 'member_login.created', 'member', p_member_id,
            jsonb_build_object('user_id', p_user_id));
end;
$$;

/**
 * The signed-in member's own record with unit/school/district names, for
 * the mobile profile. Members hold no hierarchy read permissions, so the
 * names come through here. Returns no row for non-members.
 */
create function public.my_member_record()
returns table (
    member_code text,
    full_name text,
    status text,
    joined_on date,
    valid_until date,
    unit_name text,
    unit_wing text,
    school_name text,
    district_name text
)
language sql
stable
security definer
set search_path = ''
as $$
    select m.member_code, m.full_name, m.status, m.joined_on, m.valid_until,
           u.name, u.wing, s.name, d.name
    from public.members as m
    join public.units as u on u.id = m.unit_id
    join public.schools as s on s.id = m.school_id
    join public.districts as d on d.id = m.district_id
    where m.user_id = auth.uid()
      and private.is_active_user();
$$;

-- ---------------------------------------------------------------------------
-- 9. Grants
-- ---------------------------------------------------------------------------

revoke all on function public.create_member(uuid, jsonb, jsonb, boolean) from public, anon;
revoke all on function public.update_member(uuid, jsonb) from public, anon;
revoke all on function public.get_member_contacts(uuid) from public, anon;
revoke all on function public.update_member_contacts(uuid, jsonb) from public, anon;
revoke all on function public.member_login_target(uuid) from public, anon;
revoke all on function public.link_member_account(uuid, uuid, uuid) from public, anon, authenticated;
revoke all on function public.my_member_record() from public, anon;
grant execute on function public.my_member_record() to authenticated;

grant execute on function public.create_member(uuid, jsonb, jsonb, boolean) to authenticated;
grant execute on function public.update_member(uuid, jsonb) to authenticated;
grant execute on function public.get_member_contacts(uuid) to authenticated;
grant execute on function public.update_member_contacts(uuid, jsonb) to authenticated;
grant execute on function public.member_login_target(uuid) to authenticated;
grant execute on function public.link_member_account(uuid, uuid, uuid) to service_role;
