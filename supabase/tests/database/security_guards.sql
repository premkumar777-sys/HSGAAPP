-- Whole-database guards from the pre-launch security review. Supabase's
-- default privileges give every NEW table, function and sequence in public
-- to anon and authenticated; each migration must take that back. These tests
-- fail if one forgets, or if a change widens access without review.
begin;

create extension if not exists pgtap with schema extensions;

select extensions.plan(12);

-- Tables -------------------------------------------------------------------

select is_empty($$
    select c.relname from pg_class as c
    where c.relnamespace = 'public'::regnamespace and c.relkind in ('r', 'p') and not c.relrowsecurity
$$, 'every public table has row-level security');

select is_empty($$
    select c.relnamespace::regnamespace || '.' || c.relname from pg_class as c
    where c.relnamespace in ('public'::regnamespace, 'private'::regnamespace) and c.relkind in ('r', 'p', 'v', 'm')
      and has_table_privilege('anon', c.oid, 'select, insert, update, delete, truncate, references, trigger')
$$, 'signed-out visitors cannot touch any table');

select is_empty($$
    select c.relname from pg_class as c
    where c.relnamespace = 'private'::regnamespace and c.relkind in ('r', 'p', 'v', 'm')
      and has_table_privilege('authenticated', c.oid, 'select, insert, update, delete, truncate, references, trigger')
$$, 'signed-in users cannot touch private tables');

select is_empty($$
    select c.relname || ' ' || p.privilege
    from pg_class as c
    cross join unnest(array['insert', 'delete', 'truncate', 'references', 'trigger']) as p(privilege)
    where c.relnamespace = 'public'::regnamespace and c.relkind in ('r', 'p')
      and has_table_privilege('authenticated', c.oid, p.privilege)
$$, 'signed-in users change data only through checked functions (no direct insert or delete)');

select results_eq($$
    select (c.relname::text || '.' || a.attname::text) collate "default"
    from pg_class as c join pg_attribute as a on a.attrelid = c.oid and a.attnum > 0 and not a.attisdropped
    where c.relnamespace = 'public'::regnamespace and c.relkind in ('r', 'p')
      and has_column_privilege('authenticated', c.oid, a.attnum, 'update')
    order by 1
$$, $$ values ('profiles.display_name') $$,
'the only column a signed-in user may update directly is their own display name');

select is_empty($$
    select c.relname from pg_class as c
    where c.relnamespace = 'public'::regnamespace and c.relkind in ('v', 'm')
$$, 'no views in public (a view would bypass row-level security)');

-- Functions and sequences -------------------------------------------------

select results_eq($$
    select p.proname::text collate "default" from pg_proc as p
    where p.pronamespace in ('public'::regnamespace, 'private'::regnamespace)
      and has_function_privilege('anon', p.oid, 'execute')
    order by 1
$$, $$ values ('record_failed_sign_in'), ('verify_certificate') $$,
'signed-out visitors can call only the certificate check and failed sign-in recording');

select is_empty($$
    select p.oid::regprocedure::text from pg_proc as p
    where p.pronamespace in ('public'::regnamespace, 'private'::regnamespace) and p.prosecdef
      and not exists (select 1 from unnest(p.proconfig) as c where c like 'search_path=%')
$$, 'every function running with raised rights fixes its search_path');

select is_empty($$
    select s.oid::regclass::text from pg_class as s
    where s.relkind = 'S' and s.relnamespace in ('public'::regnamespace, 'private'::regnamespace)
      and (has_sequence_privilege('anon', s.oid, 'usage, update')
           or has_sequence_privilege('authenticated', s.oid, 'usage, update'))
$$, 'number sequences (member, certificate, badge numbers) are server-only');

-- Roles and files ----------------------------------------------------------

-- assign_role checks users.manage anywhere in the organisation, which is safe
-- only while just the Super Admin has it. Giving it to a narrower role needs
-- assign_role to check scope and role level first.
select results_eq($$
    select r.code::text collate "default" from public.roles as r
    join public.role_permissions as rp on rp.role_id = r.id
    join public.permissions as p on p.id = rp.permission_id
    where p.code = 'users.manage' order by 1
$$, $$ values ('super_admin') $$, 'only the Super Admin can create users and assign roles');

select is_empty($$ select id from storage.buckets where public $$, 'no public file buckets');

select is_empty($$
    select policyname from pg_policies
    where schemaname = 'storage' and (roles && array['anon', 'authenticated', 'public']::name[])
$$, 'files are reachable only through the server''s signed links');

select * from extensions.finish();
rollback;
