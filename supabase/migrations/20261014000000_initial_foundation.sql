create schema if not exists private;

revoke all on schema private from public, anon, authenticated;
grant usage on schema private to authenticated;

create table public.organisations (
    id uuid primary key default gen_random_uuid(),
    name text not null,
    code text not null unique,
    created_at timestamptz not null default now(),
    constraint organisations_name_not_blank check (length(btrim(name)) > 0),
    constraint organisations_code_not_blank check (length(btrim(code)) > 0)
);

create table public.districts (
    id uuid primary key default gen_random_uuid(),
    organisation_id uuid not null references public.organisations (id) on delete restrict,
    name text not null,
    code text not null,
    created_at timestamptz not null default now(),
    constraint districts_name_not_blank check (length(btrim(name)) > 0),
    constraint districts_code_not_blank check (length(btrim(code)) > 0),
    constraint districts_organisation_code_unique unique (organisation_id, code),
    constraint districts_organisation_id_unique unique (organisation_id, id)
);

create table public.schools (
    id uuid primary key default gen_random_uuid(),
    organisation_id uuid not null,
    district_id uuid not null,
    name text not null,
    code text not null,
    created_at timestamptz not null default now(),
    constraint schools_name_not_blank check (length(btrim(name)) > 0),
    constraint schools_code_not_blank check (length(btrim(code)) > 0),
    constraint schools_district_code_unique unique (district_id, code),
    constraint schools_organisation_district_id_unique
        unique (organisation_id, district_id, id),
    constraint schools_district_belongs_to_organisation
        foreign key (organisation_id, district_id)
        references public.districts (organisation_id, id) on delete restrict
);

create table public.units (
    id uuid primary key default gen_random_uuid(),
    organisation_id uuid not null,
    district_id uuid not null,
    school_id uuid not null,
    name text not null,
    code text not null,
    created_at timestamptz not null default now(),
    constraint units_name_not_blank check (length(btrim(name)) > 0),
    constraint units_code_not_blank check (length(btrim(code)) > 0),
    constraint units_school_code_unique unique (school_id, code),
    constraint units_organisation_district_school_id_unique
        unique (organisation_id, district_id, school_id, id),
    constraint units_school_belongs_to_organisation_and_district
        foreign key (organisation_id, district_id, school_id)
        references public.schools (organisation_id, district_id, id) on delete restrict
);

create table public.profiles (
    id uuid primary key references auth.users (id) on delete cascade,
    display_name text,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),
    constraint profiles_display_name_not_blank
        check (display_name is null or length(btrim(display_name)) > 0)
);

create table public.roles (
    id uuid primary key default gen_random_uuid(),
    code text not null unique,
    name text not null,
    created_at timestamptz not null default now(),
    constraint roles_code_not_blank check (length(btrim(code)) > 0),
    constraint roles_name_not_blank check (length(btrim(name)) > 0)
);

create table public.permissions (
    id uuid primary key default gen_random_uuid(),
    code text not null unique,
    description text not null,
    created_at timestamptz not null default now(),
    constraint permissions_code_not_blank check (length(btrim(code)) > 0),
    constraint permissions_description_not_blank
        check (length(btrim(description)) > 0)
);

create table public.role_permissions (
    role_id uuid not null references public.roles (id) on delete cascade,
    permission_id uuid not null references public.permissions (id) on delete cascade,
    created_at timestamptz not null default now(),
    primary key (role_id, permission_id)
);

create table public.user_assignments (
    id uuid primary key default gen_random_uuid(),
    user_id uuid not null references auth.users (id) on delete cascade,
    role_id uuid not null references public.roles (id) on delete restrict,
    organisation_id uuid not null references public.organisations (id) on delete restrict,
    district_id uuid,
    school_id uuid,
    unit_id uuid,
    created_at timestamptz not null default now(),
    constraint user_assignments_scope_is_a_contiguous_path check (
        (district_id is null and school_id is null and unit_id is null)
        or (district_id is not null and school_id is null and unit_id is null)
        or (district_id is not null and school_id is not null and unit_id is null)
        or (district_id is not null and school_id is not null and unit_id is not null)
    ),
    constraint user_assignments_district_in_organisation
        foreign key (organisation_id, district_id)
        references public.districts (organisation_id, id) on delete restrict,
    constraint user_assignments_school_in_district
        foreign key (organisation_id, district_id, school_id)
        references public.schools (organisation_id, district_id, id) on delete restrict,
    constraint user_assignments_unit_in_school
        foreign key (organisation_id, district_id, school_id, unit_id)
        references public.units (organisation_id, district_id, school_id, id)
        on delete restrict,
    constraint user_assignments_unique_scope
        unique nulls not distinct
        (user_id, role_id, organisation_id, district_id, school_id, unit_id)
);

create index user_assignments_user_id_idx on public.user_assignments (user_id);
create index user_assignments_scope_idx
    on public.user_assignments (organisation_id, district_id, school_id, unit_id);

create table public.audit_events (
    id uuid primary key default gen_random_uuid(),
    actor_user_id uuid,
    organisation_id uuid references public.organisations (id) on delete restrict,
    action text not null,
    entity_type text not null,
    entity_id uuid,
    occurred_at timestamptz not null default now(),
    details jsonb not null default '{}'::jsonb,
    constraint audit_events_action_not_blank check (length(btrim(action)) > 0),
    constraint audit_events_entity_type_not_blank
        check (length(btrim(entity_type)) > 0),
    constraint audit_events_details_is_object
        check (jsonb_typeof(details) = 'object')
);

create index audit_events_organisation_occurred_at_idx
    on public.audit_events (organisation_id, occurred_at desc);
create index audit_events_actor_occurred_at_idx
    on public.audit_events (actor_user_id, occurred_at desc);

insert into public.roles (code, name) values
    ('organisation_admin', 'Organisation administrator'),
    ('district_admin', 'District administrator'),
    ('school_coordinator', 'School coordinator'),
    ('unit_leader', 'Unit leader'),
    ('member', 'Member');

insert into public.permissions (code, description) values
    ('organisations.read', 'Read the assigned organisation hierarchy'),
    ('districts.read', 'Read districts in the assigned scope'),
    ('schools.read', 'Read schools in the assigned scope'),
    ('units.read', 'Read units in the assigned scope');

insert into public.role_permissions (role_id, permission_id)
select roles.id, permissions.id
from public.roles
cross join public.permissions
where roles.code = 'organisation_admin'
   or (roles.code = 'district_admin'
       and permissions.code in (
           'organisations.read', 'districts.read', 'schools.read', 'units.read'
       ))
   or (roles.code = 'school_coordinator'
       and permissions.code in (
           'organisations.read', 'districts.read', 'schools.read', 'units.read'
       ))
   or (roles.code = 'unit_leader'
       and permissions.code in (
           'organisations.read', 'districts.read', 'schools.read', 'units.read'
       ));

create function private.has_permission(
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
    select auth.uid() is not null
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
             and (p_district_id is null
                  or assignment.district_id is null
                  or assignment.district_id = p_district_id)
             and (p_school_id is null
                  or assignment.school_id is null
                  or assignment.school_id = p_school_id)
             and (p_unit_id is null
                  or assignment.unit_id is null
                  or assignment.unit_id = p_unit_id)
       );
$$;

revoke all on function private.has_permission(text, uuid, uuid, uuid, uuid)
    from public, anon;
grant execute on function private.has_permission(text, uuid, uuid, uuid, uuid)
    to authenticated;

create function private.update_updated_at()
returns trigger
language plpgsql
set search_path = pg_catalog
as $$
begin
    new.updated_at := now();
    return new;
end;
$$;

revoke all on function private.update_updated_at() from public, anon, authenticated;

create trigger profiles_update_updated_at
before update on public.profiles
for each row execute function private.update_updated_at();

create function public.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
    insert into public.profiles (id) values (new.id);
    return new;
end;
$$;

revoke all on function public.handle_new_auth_user() from public, anon, authenticated;
grant execute on function public.handle_new_auth_user() to supabase_auth_admin;

create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_auth_user();

alter table public.organisations enable row level security;
alter table public.districts enable row level security;
alter table public.schools enable row level security;
alter table public.units enable row level security;
alter table public.profiles enable row level security;
alter table public.roles enable row level security;
alter table public.permissions enable row level security;
alter table public.role_permissions enable row level security;
alter table public.user_assignments enable row level security;
alter table public.audit_events enable row level security;

create policy "Read organisations in assigned scope"
    on public.organisations for select to authenticated
    using (private.has_permission('organisations.read', id));

create policy "Read districts in assigned scope"
    on public.districts for select to authenticated
    using (
        private.has_permission('districts.read', organisation_id, id)
    );

create policy "Read schools in assigned scope"
    on public.schools for select to authenticated
    using (
        private.has_permission('schools.read', organisation_id, district_id, id)
    );

create policy "Read units in assigned scope"
    on public.units for select to authenticated
    using (
        private.has_permission(
            'units.read', organisation_id, district_id, school_id, id
        )
    );

create policy "Read own profile"
    on public.profiles for select to authenticated
    using (id = (select auth.uid()));

create policy "Update own profile"
    on public.profiles for update to authenticated
    using (id = (select auth.uid()))
    with check (id = (select auth.uid()));

create policy "Read role catalog"
    on public.roles for select to authenticated
    using (true);

create policy "Read permission catalog"
    on public.permissions for select to authenticated
    using (true);

create policy "Read role permission catalog"
    on public.role_permissions for select to authenticated
    using (true);

create policy "Read own assignments"
    on public.user_assignments for select to authenticated
    using (user_id = (select auth.uid()));

revoke all on table
    public.organisations,
    public.districts,
    public.schools,
    public.units,
    public.profiles,
    public.roles,
    public.permissions,
    public.role_permissions,
    public.user_assignments,
    public.audit_events
from public, anon, authenticated;

grant select on table
    public.organisations,
    public.districts,
    public.schools,
    public.units,
    public.roles,
    public.permissions,
    public.role_permissions
to authenticated;

grant select, update (display_name) on table public.profiles to authenticated;
grant select on table public.user_assignments to authenticated;

grant select, insert, update, delete on table
    public.organisations,
    public.districts,
    public.schools,
    public.units,
    public.roles,
    public.permissions,
    public.role_permissions,
    public.user_assignments
to service_role;
grant select, insert, update, delete on table public.profiles to service_role;
revoke all on table public.audit_events from service_role;
grant select, insert on table public.audit_events to service_role;

comment on table public.user_assignments is
    'Role and scope assignments are provisioned only by trusted server-side code or reviewed migrations.';
comment on table public.audit_events is
    'No client grants or RLS policies: trusted server-side code may read and append audit events, but cannot update or delete them.';
comment on function private.has_permission(text, uuid, uuid, uuid, uuid) is
    'RLS helper: derives authority from the authenticated user''s database assignments; never from client-supplied role claims.';
