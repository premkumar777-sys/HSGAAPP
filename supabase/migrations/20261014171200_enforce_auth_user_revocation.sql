create function private.is_active_user()
returns boolean
language sql
stable
security definer
set search_path = pg_catalog
as $$
    select auth.uid() is not null
       and exists (
           select 1
           from auth.users as auth_user
           where auth_user.id = auth.uid()
             and auth_user.deleted_at is null
             and (
                 auth_user.banned_until is null
                 or auth_user.banned_until <= now()
             )
       );
$$;

revoke all on function private.is_active_user() from public, anon;
grant execute on function private.is_active_user() to authenticated;

create or replace function private.has_permission(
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

drop policy "Read own profile" on public.profiles;
create policy "Read own profile"
    on public.profiles for select to authenticated
    using (id = (select auth.uid()) and (select private.is_active_user()));

drop policy "Update own profile" on public.profiles;
create policy "Update own profile"
    on public.profiles for update to authenticated
    using (id = (select auth.uid()) and (select private.is_active_user()))
    with check (id = (select auth.uid()) and (select private.is_active_user()));

drop policy "Read role catalog" on public.roles;
create policy "Read role catalog"
    on public.roles for select to authenticated
    using ((select private.is_active_user()));

drop policy "Read permission catalog" on public.permissions;
create policy "Read permission catalog"
    on public.permissions for select to authenticated
    using ((select private.is_active_user()));

drop policy "Read role permission catalog" on public.role_permissions;
create policy "Read role permission catalog"
    on public.role_permissions for select to authenticated
    using ((select private.is_active_user()));

drop policy "Read own assignments" on public.user_assignments;
create policy "Read own assignments"
    on public.user_assignments for select to authenticated
    using (user_id = (select auth.uid()) and (select private.is_active_user()));
