-- User administration (PRD §6 Super Admin: user and role control).
--
-- Accounts are created by the admin-create-user Edge Function (it needs the
-- Auth admin API). Everything that can run in the database runs here, with the
-- caller's own identity, so permission checks use auth.uid() and every change
-- writes an audit event in the same transaction.
--
-- * public.can_manage_users(org)           caller holds users.manage there?
-- * public.assign_role(...)                add a role + scope, audited
-- * public.revoke_role(assignment_id)      remove a role + scope, audited
-- * public.list_organisation_users(org)    users and their roles, for admins
-- * profiles.must_change_password + public.complete_password_change()

-- ---------------------------------------------------------------------------
-- Temporary-password flag
-- ---------------------------------------------------------------------------

alter table public.profiles
    add column must_change_password boolean not null default false;

comment on column public.profiles.must_change_password is
    'Set when an administrator created the account with a temporary password; cleared by complete_password_change().';

create function public.complete_password_change()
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
end;
$$;

-- ---------------------------------------------------------------------------
-- Permission check for the Edge Function and the web portal
-- ---------------------------------------------------------------------------

create function public.can_manage_users(p_organisation_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
    select private.has_permission('users.manage', p_organisation_id);
$$;

-- ---------------------------------------------------------------------------
-- Assign a role
-- ---------------------------------------------------------------------------

create function public.assign_role(
    p_user_id uuid,
    p_role_code text,
    p_organisation_id uuid,
    p_district_id uuid default null,
    p_school_id uuid default null,
    p_unit_id uuid default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_role_id uuid;
    v_assignment_id uuid;
begin
    if not private.has_permission('users.manage', p_organisation_id) then
        raise exception 'Not allowed to manage users in this organisation'
            using errcode = '42501';
    end if;

    select id into v_role_id from public.roles where code = p_role_code;
    if v_role_id is null then
        raise exception 'Unknown role' using errcode = '22023';
    end if;

    -- Scope depth (trigger) and hierarchy membership (foreign keys) are
    -- enforced by the table itself.
    insert into public.user_assignments (
        user_id, role_id, organisation_id, district_id, school_id, unit_id
    ) values (
        p_user_id, v_role_id, p_organisation_id, p_district_id, p_school_id, p_unit_id
    )
    returning id into v_assignment_id;

    insert into public.audit_events (
        actor_user_id, organisation_id, action, entity_type, entity_id, details
    ) values (
        auth.uid(), p_organisation_id, 'user_assignment.created',
        'user_assignment', v_assignment_id,
        jsonb_build_object(
            'user_id', p_user_id,
            'role_code', p_role_code,
            'district_id', p_district_id,
            'school_id', p_school_id,
            'unit_id', p_unit_id
        )
    );

    return v_assignment_id;
end;
$$;

-- ---------------------------------------------------------------------------
-- Revoke a role
-- ---------------------------------------------------------------------------

create function public.revoke_role(p_assignment_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_assignment public.user_assignments%rowtype;
    v_role_code text;
begin
    select * into v_assignment
    from public.user_assignments
    where id = p_assignment_id;

    -- Same error whether the row is missing or out of scope, so the function
    -- does not reveal assignments the caller cannot manage.
    if v_assignment.id is null
       or not private.has_permission('users.manage', v_assignment.organisation_id) then
        raise exception 'Not allowed to manage this assignment'
            using errcode = '42501';
    end if;

    -- Prevents an administrator from locking themselves out.
    if v_assignment.user_id = auth.uid() then
        raise exception 'You cannot remove your own role'
            using errcode = '42501';
    end if;

    select code into v_role_code from public.roles where id = v_assignment.role_id;

    delete from public.user_assignments where id = p_assignment_id;

    insert into public.audit_events (
        actor_user_id, organisation_id, action, entity_type, entity_id, details
    ) values (
        auth.uid(), v_assignment.organisation_id, 'user_assignment.revoked',
        'user_assignment', p_assignment_id,
        jsonb_build_object(
            'user_id', v_assignment.user_id,
            'role_code', v_role_code,
            'district_id', v_assignment.district_id,
            'school_id', v_assignment.school_id,
            'unit_id', v_assignment.unit_id
        )
    );
end;
$$;

-- ---------------------------------------------------------------------------
-- List users with roles in an organisation
-- ---------------------------------------------------------------------------

create function public.list_organisation_users(p_organisation_id uuid)
returns table (
    user_id uuid,
    email text,
    display_name text,
    is_active boolean,
    assignment_id uuid,
    role_code text,
    role_name text,
    district_name text,
    school_name text,
    unit_name text,
    assigned_at timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
    if not private.has_permission('users.manage', p_organisation_id) then
        raise exception 'Not allowed to manage users in this organisation'
            using errcode = '42501';
    end if;

    return query
    select
        auth_user.id,
        auth_user.email::text,
        profile.display_name,
        (auth_user.deleted_at is null
         and (auth_user.banned_until is null or auth_user.banned_until <= now())),
        assignment.id,
        role.code,
        role.name,
        district.name,
        school.name,
        unit.name,
        assignment.created_at
    from public.user_assignments as assignment
    join auth.users as auth_user on auth_user.id = assignment.user_id
    join public.roles as role on role.id = assignment.role_id
    left join public.profiles as profile on profile.id = assignment.user_id
    left join public.districts as district on district.id = assignment.district_id
    left join public.schools as school on school.id = assignment.school_id
    left join public.units as unit on unit.id = assignment.unit_id
    where assignment.organisation_id = p_organisation_id
    order by profile.display_name nulls last, auth_user.email, role.code;
end;
$$;

-- ---------------------------------------------------------------------------
-- Grants: signed-in users may call these; each function checks permission.
-- ---------------------------------------------------------------------------

revoke all on function public.complete_password_change() from public, anon;
revoke all on function public.can_manage_users(uuid) from public, anon;
revoke all on function public.assign_role(uuid, text, uuid, uuid, uuid, uuid) from public, anon;
revoke all on function public.revoke_role(uuid) from public, anon;
revoke all on function public.list_organisation_users(uuid) from public, anon;

grant execute on function public.complete_password_change() to authenticated;
grant execute on function public.can_manage_users(uuid) to authenticated;
grant execute on function public.assign_role(uuid, text, uuid, uuid, uuid, uuid) to authenticated;
grant execute on function public.revoke_role(uuid) to authenticated;
grant execute on function public.list_organisation_users(uuid) to authenticated;
