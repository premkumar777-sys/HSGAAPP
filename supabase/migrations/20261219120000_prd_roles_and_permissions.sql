-- PRD v1.0 §6 roles, role scope levels and the first module permissions.
--
-- * Renames/extends the foundation role catalog to the PRD roles. Safe
--   because no production assignments exist yet (role ids are unchanged,
--   so any existing assignment keeps pointing at the renamed role).
-- * Adds roles.scope_level and a trigger so an assignment's scope depth
--   must match its role (e.g. a Scout Master is assigned to a unit, a
--   District Official to a district).
-- * Adds users.manage, audit.read and finance.read. Finance write
--   permissions wait for HSGA's fee and approval rules (PRD §15).

-- ---------------------------------------------------------------------------
-- 1. Role catalog: rename foundation roles, add the missing PRD roles
-- ---------------------------------------------------------------------------

alter table public.roles add column scope_level text;

update public.roles set code = 'super_admin', name = 'Super Administrator'
where code = 'organisation_admin';

update public.roles set code = 'district_official', name = 'District Official'
where code = 'district_admin';

update public.roles set name = 'Principal / School Coordinator'
where code = 'school_coordinator';

update public.roles set code = 'scout_master', name = 'Scout Master'
where code = 'unit_leader';

insert into public.roles (code, name) values
    ('state_official', 'State Official'),
    ('guide_captain', 'Guide Captain'),
    ('secretary', 'Secretary'),
    ('treasurer', 'Treasurer');

update public.roles set scope_level = case code
    when 'super_admin' then 'organisation'
    when 'state_official' then 'organisation'
    when 'secretary' then 'organisation'
    when 'treasurer' then 'organisation'
    when 'district_official' then 'district'
    when 'school_coordinator' then 'school'
    when 'scout_master' then 'unit'
    when 'guide_captain' then 'unit'
    when 'member' then 'unit'
end;

alter table public.roles
    alter column scope_level set not null,
    add constraint roles_scope_level_valid
        check (scope_level in ('organisation', 'district', 'school', 'unit'));

comment on column public.roles.scope_level is
    'Hierarchy level an assignment of this role must target: organisation, district, school or unit.';

-- ---------------------------------------------------------------------------
-- 2. Assignment scope must match the role's scope level
-- ---------------------------------------------------------------------------

create function private.enforce_assignment_scope_level()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
    required_level text;
    actual_level text;
begin
    select role.scope_level into required_level
    from public.roles as role
    where role.id = new.role_id;

    actual_level := case
        when new.unit_id is not null then 'unit'
        when new.school_id is not null then 'school'
        when new.district_id is not null then 'district'
        else 'organisation'
    end;

    if required_level is distinct from actual_level then
        raise exception
            'Role requires a % level assignment, but this assignment is at % level',
            required_level, actual_level
            using errcode = '23514';
    end if;

    return new;
end;
$$;

revoke all on function private.enforce_assignment_scope_level()
    from public, anon, authenticated;

create trigger user_assignments_enforce_scope_level
before insert or update of role_id, district_id, school_id, unit_id
on public.user_assignments
for each row execute function private.enforce_assignment_scope_level();

-- ---------------------------------------------------------------------------
-- 3. Permissions and role mappings
-- ---------------------------------------------------------------------------

insert into public.permissions (code, description) values
    ('users.manage', 'Create users and assign or revoke roles and scopes'),
    ('audit.read', 'Read the audit log'),
    ('finance.read', 'Read the finance dashboard and financial records');

-- Super Admin: every permission (PRD §6: all modules, user/role control,
-- audit). New permissions added later must be granted explicitly.
insert into public.role_permissions (role_id, permission_id)
select role.id, permission.id
from public.roles as role
cross join public.permissions as permission
where role.code = 'super_admin'
on conflict do nothing;

-- Hierarchy read for the new non-member roles (existing renamed roles keep
-- their foundation mappings).
insert into public.role_permissions (role_id, permission_id)
select role.id, permission.id
from public.roles as role
cross join public.permissions as permission
where role.code in ('state_official', 'guide_captain', 'secretary', 'treasurer')
  and permission.code in (
      'organisations.read', 'districts.read', 'schools.read', 'units.read'
  )
on conflict do nothing;

-- Finance read: Secretary and Treasurer (PRD §5, §15). Super Admin has it above.
insert into public.role_permissions (role_id, permission_id)
select role.id, permission.id
from public.roles as role
cross join public.permissions as permission
where role.code in ('secretary', 'treasurer')
  and permission.code = 'finance.read'
on conflict do nothing;
