begin;

create extension if not exists pgtap with schema extensions;

select extensions.plan(20);

-- Synthetic fixtures only.
insert into auth.users (id, email, raw_app_meta_data, raw_user_meta_data)
values
    ('11000000-0000-0000-0000-000000000001', 'treasurer@roles.test.invalid', '{}', '{}'),
    ('11000000-0000-0000-0000-000000000002', 'district@roles.test.invalid', '{}', '{}'),
    ('11000000-0000-0000-0000-000000000003', 'scoutmaster@roles.test.invalid', '{}', '{}');

insert into public.organisations (id, name, code)
values
    ('21000000-0000-0000-0000-000000000001', 'Fictional Organisation A', 'ROLE-A'),
    ('21000000-0000-0000-0000-000000000002', 'Fictional Organisation B', 'ROLE-B');

insert into public.districts (id, organisation_id, name, code)
values
    ('31000000-0000-0000-0000-000000000001', '21000000-0000-0000-0000-000000000001', 'District A1', 'A1'),
    ('31000000-0000-0000-0000-000000000002', '21000000-0000-0000-0000-000000000001', 'District A2', 'A2'),
    ('31000000-0000-0000-0000-000000000003', '21000000-0000-0000-0000-000000000002', 'District B1', 'B1');

insert into public.schools (id, organisation_id, district_id, name, code)
values
    ('41000000-0000-0000-0000-000000000001', '21000000-0000-0000-0000-000000000001', '31000000-0000-0000-0000-000000000001', 'School A1-1', 'S11');

insert into public.units (id, organisation_id, district_id, school_id, name, code)
values
    ('51000000-0000-0000-0000-000000000001', '21000000-0000-0000-0000-000000000001', '31000000-0000-0000-0000-000000000001', '41000000-0000-0000-0000-000000000001', 'Unit A1-1-1', 'U111'),
    ('51000000-0000-0000-0000-000000000002', '21000000-0000-0000-0000-000000000001', '31000000-0000-0000-0000-000000000001', '41000000-0000-0000-0000-000000000001', 'Unit A1-1-2', 'U112');

-- ---------------------------------------------------------------------------
-- Role catalog (PRD §6)
-- ---------------------------------------------------------------------------

select extensions.results_eq(
    $$select code, scope_level from public.roles order by code$$,
    $$values
        ('district_official', 'district'),
        ('guide_captain', 'unit'),
        ('member', 'unit'),
        ('school_coordinator', 'school'),
        ('scout_master', 'unit'),
        ('secretary', 'organisation'),
        ('state_official', 'organisation'),
        ('super_admin', 'organisation'),
        ('treasurer', 'organisation')$$,
    'role catalog matches the PRD roles and their scope levels'
);

select extensions.is_empty(
    $$select 1 from public.role_permissions rp
      join public.roles r on r.id = rp.role_id
      where r.code = 'member'$$,
    'member has no permissions yet'
);

select extensions.results_eq(
    $$select r.code from public.role_permissions rp
      join public.roles r on r.id = rp.role_id
      join public.permissions p on p.id = rp.permission_id
      where p.code = 'finance.read' order by r.code$$,
    $$values ('secretary'), ('super_admin'), ('treasurer')$$,
    'only Secretary, Super Admin and Treasurer can read finance'
);

select extensions.results_eq(
    $$select r.code from public.role_permissions rp
      join public.roles r on r.id = rp.role_id
      join public.permissions p on p.id = rp.permission_id
      where p.code = 'users.manage'$$,
    $$values ('super_admin')$$,
    'only Super Admin can manage users and roles'
);

select extensions.results_eq(
    $$select r.code from public.role_permissions rp
      join public.roles r on r.id = rp.role_id
      join public.permissions p on p.id = rp.permission_id
      where p.code = 'audit.read'$$,
    $$values ('super_admin')$$,
    'only Super Admin can read the audit log'
);

select extensions.is(
    (select count(*)::integer from public.role_permissions rp
       join public.roles r on r.id = rp.role_id
      where r.code = 'super_admin'),
    (select count(*)::integer from public.permissions),
    'Super Admin holds every permission in the catalog'
);

-- ---------------------------------------------------------------------------
-- Assignment scope must match the role's scope level
-- ---------------------------------------------------------------------------

select extensions.throws_ok(
    $$insert into public.user_assignments (user_id, role_id, organisation_id)
      select '11000000-0000-0000-0000-000000000002', id, '21000000-0000-0000-0000-000000000001'
      from public.roles where code = 'district_official'$$,
    '23514',
    null,
    'a District Official cannot be assigned at organisation level'
);

select extensions.throws_ok(
    $$insert into public.user_assignments (user_id, role_id, organisation_id, district_id)
      select '11000000-0000-0000-0000-000000000003', id,
             '21000000-0000-0000-0000-000000000001', '31000000-0000-0000-0000-000000000001'
      from public.roles where code = 'scout_master'$$,
    '23514',
    null,
    'a Scout Master cannot be assigned at district level'
);

select extensions.throws_ok(
    $$insert into public.user_assignments (user_id, role_id, organisation_id, district_id)
      select '11000000-0000-0000-0000-000000000001', id,
             '21000000-0000-0000-0000-000000000001', '31000000-0000-0000-0000-000000000001'
      from public.roles where code = 'super_admin'$$,
    '23514',
    null,
    'a Super Admin cannot be assigned at district level'
);

select extensions.lives_ok(
    $$insert into public.user_assignments (user_id, role_id, organisation_id, district_id, school_id, unit_id)
      select '11000000-0000-0000-0000-000000000003', id,
             '21000000-0000-0000-0000-000000000001', '31000000-0000-0000-0000-000000000001',
             '41000000-0000-0000-0000-000000000001', '51000000-0000-0000-0000-000000000001'
      from public.roles where code = 'scout_master'$$,
    'a Scout Master can be assigned to a unit'
);

select extensions.lives_ok(
    $$insert into public.user_assignments (user_id, role_id, organisation_id)
      select '11000000-0000-0000-0000-000000000001', id, '21000000-0000-0000-0000-000000000001'
      from public.roles where code = 'treasurer'$$,
    'a Treasurer can be assigned at organisation level'
);

select extensions.lives_ok(
    $$insert into public.user_assignments (user_id, role_id, organisation_id, district_id)
      select '11000000-0000-0000-0000-000000000002', id,
             '21000000-0000-0000-0000-000000000001', '31000000-0000-0000-0000-000000000001'
      from public.roles where code = 'district_official'$$,
    'a District Official can be assigned to a district'
);

select extensions.throws_ok(
    $$update public.user_assignments set unit_id = null
      where user_id = '11000000-0000-0000-0000-000000000003'$$,
    '23514',
    null,
    'an assignment cannot be moved to a scope level its role does not allow'
);

-- ---------------------------------------------------------------------------
-- Treasurer session (organisation A)
-- ---------------------------------------------------------------------------

set local role authenticated;
select set_config('request.jwt.claim.sub', '11000000-0000-0000-0000-000000000001', true);
select set_config(
    'request.jwt.claims',
    '{"sub":"11000000-0000-0000-0000-000000000001","role":"authenticated"}',
    true
);

select extensions.ok(
    private.has_permission('finance.read', '21000000-0000-0000-0000-000000000001'),
    'Treasurer can read finance in their organisation'
);
select extensions.ok(
    not private.has_permission('finance.read', '21000000-0000-0000-0000-000000000002'),
    'Treasurer cannot read finance in another organisation'
);
select extensions.is(
    (select count(*)::integer from public.districts),
    2,
    'Treasurer reads every district in their organisation only'
);

-- ---------------------------------------------------------------------------
-- District Official session (district A1)
-- ---------------------------------------------------------------------------

reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub', '11000000-0000-0000-0000-000000000002', true);
select set_config(
    'request.jwt.claims',
    '{"sub":"11000000-0000-0000-0000-000000000002","role":"authenticated"}',
    true
);

select extensions.ok(
    not private.has_permission(
        'finance.read', '21000000-0000-0000-0000-000000000001', '31000000-0000-0000-0000-000000000001'
    ),
    'District Official cannot read finance, even in their own district'
);
select extensions.ok(
    not private.has_permission('users.manage', '21000000-0000-0000-0000-000000000001'),
    'District Official cannot manage users'
);

-- ---------------------------------------------------------------------------
-- Scout Master session (unit A1-1-1)
-- ---------------------------------------------------------------------------

reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub', '11000000-0000-0000-0000-000000000003', true);
select set_config(
    'request.jwt.claims',
    '{"sub":"11000000-0000-0000-0000-000000000003","role":"authenticated"}',
    true
);

select extensions.is(
    (select count(*)::integer from public.units),
    1,
    'Scout Master reads only their own unit'
);
select extensions.ok(
    not private.has_permission('finance.read', '21000000-0000-0000-0000-000000000001'),
    'Scout Master cannot read finance'
);

select * from extensions.finish();
rollback;
