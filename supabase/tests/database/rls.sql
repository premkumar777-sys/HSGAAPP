begin;

create extension if not exists pgtap with schema extensions;

select extensions.plan(31);

insert into auth.users (id, email, raw_app_meta_data, raw_user_meta_data)
values
    ('10000000-0000-0000-0000-000000000001', 'district@rls.test.invalid', '{}', '{}'),
    ('10000000-0000-0000-0000-000000000002', 'school@rls.test.invalid', '{}', '{}');

insert into public.organisations (id, name, code)
values
    ('20000000-0000-0000-0000-000000000001', 'Fictional Organisation A', 'TEST-A'),
    ('20000000-0000-0000-0000-000000000002', 'Fictional Organisation B', 'TEST-B');

insert into public.districts (id, organisation_id, name, code)
values
    ('30000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001', 'District A1', 'A1'),
    ('30000000-0000-0000-0000-000000000002', '20000000-0000-0000-0000-000000000001', 'District A2', 'A2'),
    ('30000000-0000-0000-0000-000000000003', '20000000-0000-0000-0000-000000000002', 'District B1', 'B1');

insert into public.schools (id, organisation_id, district_id, name, code)
values
    ('40000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001', '30000000-0000-0000-0000-000000000001', 'School A1-1', 'S11'),
    ('40000000-0000-0000-0000-000000000002', '20000000-0000-0000-0000-000000000001', '30000000-0000-0000-0000-000000000001', 'School A1-2', 'S12'),
    ('40000000-0000-0000-0000-000000000003', '20000000-0000-0000-0000-000000000001', '30000000-0000-0000-0000-000000000002', 'School A2-1', 'S21'),
    ('40000000-0000-0000-0000-000000000004', '20000000-0000-0000-0000-000000000002', '30000000-0000-0000-0000-000000000003', 'School B1-1', 'S31');

insert into public.units (id, organisation_id, district_id, school_id, name, code)
values
    ('50000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001', '30000000-0000-0000-0000-000000000001', '40000000-0000-0000-0000-000000000001', 'Unit A1-1-1', 'U111'),
    ('50000000-0000-0000-0000-000000000002', '20000000-0000-0000-0000-000000000001', '30000000-0000-0000-0000-000000000001', '40000000-0000-0000-0000-000000000002', 'Unit A1-2-1', 'U121'),
    ('50000000-0000-0000-0000-000000000003', '20000000-0000-0000-0000-000000000001', '30000000-0000-0000-0000-000000000002', '40000000-0000-0000-0000-000000000003', 'Unit A2-1-1', 'U211'),
    ('50000000-0000-0000-0000-000000000004', '20000000-0000-0000-0000-000000000002', '30000000-0000-0000-0000-000000000003', '40000000-0000-0000-0000-000000000004', 'Unit B1-1-1', 'U311');

insert into public.user_assignments (
    user_id, role_id, organisation_id, district_id
)
select
    '10000000-0000-0000-0000-000000000001',
    roles.id,
    '20000000-0000-0000-0000-000000000001',
    '30000000-0000-0000-0000-000000000001'
from public.roles
where roles.code = 'district_official';

insert into public.user_assignments (
    user_id, role_id, organisation_id, district_id, school_id
)
select
    '10000000-0000-0000-0000-000000000002',
    roles.id,
    '20000000-0000-0000-0000-000000000001',
    '30000000-0000-0000-0000-000000000001',
    '40000000-0000-0000-0000-000000000001'
from public.roles
where roles.code = 'school_coordinator';

create function private.test_update_profile_count()
returns integer
language plpgsql
set search_path = pg_catalog
as $$
declare
    rows_updated integer;
begin
    update public.profiles
    set display_name = 'Disabled user update'
    where id = auth.uid();

    get diagnostics rows_updated = row_count;
    return rows_updated;
end;
$$;

revoke all on function private.test_update_profile_count() from public, anon;
grant execute on function private.test_update_profile_count() to authenticated;

set local role authenticated;
select set_config(
    'request.jwt.claim.sub', '10000000-0000-0000-0000-000000000001', true
);
select set_config(
    'request.jwt.claims',
    '{"sub":"10000000-0000-0000-0000-000000000001","role":"authenticated"}',
    true
);

select extensions.is(
    (select count(*)::integer from public.districts),
    1,
    'district admin reads only the assigned district'
);
select extensions.is(
    (select count(*)::integer from public.schools),
    2,
    'district admin reads schools in the assigned district only'
);
select extensions.is(
    (select count(*)::integer from public.units),
    2,
    'district admin reads units in the assigned district only'
);
select extensions.is(
    (select count(*)::integer from public.organisations),
    1,
    'district admin reads its parent organisation'
);
select extensions.is(
    (select count(*)::integer from public.user_assignments),
    1,
    'user reads only their own assignments'
);
select extensions.is(
    (select count(*)::integer from public.profiles),
    1,
    'user reads only their own profile'
);
select extensions.throws_ok(
    $$insert into public.user_assignments (
        user_id, role_id, organisation_id
    ) select auth.uid(), roles.id, '20000000-0000-0000-0000-000000000002'
      from public.roles where roles.code = 'super_admin'$$,
    '42501',
    null,
    'authenticated user cannot grant themselves an assignment'
);
select extensions.throws_ok(
    $$insert into public.organisations (name, code)
      values ('Unauthorised organisation', 'UNAUTH')$$,
    '42501',
    null,
    'authenticated user cannot create organisations'
);
select extensions.throws_ok(
    $$insert into public.audit_events (action, entity_type)
      values ('test', 'test')$$,
    '42501',
    null,
    'authenticated user cannot write audit events'
);
select extensions.throws_ok(
    $$select * from public.audit_events$$,
    '42501',
    null,
    'authenticated user cannot read audit events'
);

reset role;
update auth.users
set banned_until = now() + interval '1 hour'
where id = '10000000-0000-0000-0000-000000000001';

set local role authenticated;
select set_config(
    'request.jwt.claim.sub', '10000000-0000-0000-0000-000000000001', true
);
select set_config(
    'request.jwt.claims',
    '{"sub":"10000000-0000-0000-0000-000000000001","role":"authenticated"}',
    true
);

select extensions.is(
    (select private.is_active_user()),
    false,
    'a banned Auth user is inactive despite an otherwise valid JWT subject'
);
select extensions.is(
    (select count(*)::integer from public.organisations),
    0,
    'a banned user cannot read organisations'
);
select extensions.is(
    (select count(*)::integer from public.districts),
    0,
    'a banned user cannot read districts'
);
select extensions.is(
    (select count(*)::integer from public.schools),
    0,
    'a banned user cannot read schools'
);
select extensions.is(
    (select count(*)::integer from public.units),
    0,
    'a banned user cannot read units'
);
select extensions.is(
    (select count(*)::integer from public.profiles),
    0,
    'a banned user cannot read profiles'
);
select extensions.is(
    (select count(*)::integer from public.user_assignments),
    0,
    'a banned user cannot read assignments'
);
select extensions.is(
    (select count(*)::integer from public.roles),
    0,
    'a banned user cannot read roles'
);
select extensions.is(
    (select count(*)::integer from public.permissions),
    0,
    'a banned user cannot read permissions'
);
select extensions.is(
    (select count(*)::integer from public.role_permissions),
    0,
    'a banned user cannot read role permissions'
);
select extensions.is(
    (select private.test_update_profile_count()),
    0,
    'a banned user cannot update their profile'
);

reset role;
update auth.users
set banned_until = now() - interval '1 second'
where id = '10000000-0000-0000-0000-000000000001';
set local role authenticated;
select set_config(
    'request.jwt.claim.sub', '10000000-0000-0000-0000-000000000001', true
);
select set_config(
    'request.jwt.claims',
    '{"sub":"10000000-0000-0000-0000-000000000001","role":"authenticated"}',
    true
);

select extensions.is(
    (select private.is_active_user()),
    true,
    'an expired ban no longer blocks an otherwise assigned user'
);
select extensions.is(
    (select count(*)::integer from public.districts),
    1,
    'an expired ban restores reads for the assigned scope'
);

reset role;
update auth.users
set deleted_at = now()
where id = '10000000-0000-0000-0000-000000000001';
set local role authenticated;
select set_config(
    'request.jwt.claim.sub', '10000000-0000-0000-0000-000000000001', true
);
select set_config(
    'request.jwt.claims',
    '{"sub":"10000000-0000-0000-0000-000000000001","role":"authenticated"}',
    true
);

select extensions.is(
    (select private.is_active_user()),
    false,
    'a soft-deleted Auth user is inactive'
);
select extensions.is(
    (select count(*)::integer from public.districts),
    0,
    'a soft-deleted user cannot read the assigned scope'
);

reset role;
set local role authenticated;
select set_config(
    'request.jwt.claim.sub', '10000000-0000-0000-0000-000000000002', true
);
select set_config(
    'request.jwt.claims',
    '{"sub":"10000000-0000-0000-0000-000000000002","role":"authenticated"}',
    true
);

select extensions.is(
    (select count(*)::integer from public.schools),
    1,
    'school coordinator reads only the assigned school'
);
select extensions.is(
    (select count(*)::integer from public.units),
    1,
    'school coordinator reads units only in the assigned school'
);
select extensions.is(
    (select count(*)::integer from public.districts),
    1,
    'school coordinator reads the assigned school district'
);
select extensions.is(
    (select count(*)::integer from public.organisations),
    1,
    'school coordinator reads its parent organisation'
);
select extensions.is(
    (select count(*)::integer from public.profiles),
    1,
    'school coordinator cannot read another user profile'
);
select extensions.is(
    (select count(*)::integer from public.user_assignments),
    1,
    'school coordinator cannot read another user assignment'
);

select * from extensions.finish();
rollback;
