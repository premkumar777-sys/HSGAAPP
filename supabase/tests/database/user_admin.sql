begin;

create extension if not exists pgtap with schema extensions;

select extensions.plan(17);

-- Synthetic fixtures only.
insert into auth.users (id, email, raw_app_meta_data, raw_user_meta_data)
values
    ('12000000-0000-0000-0000-000000000001', 'superadmin@user-admin.test.invalid', '{}', '{}'),
    ('12000000-0000-0000-0000-000000000002', 'district@user-admin.test.invalid', '{}', '{}'),
    ('12000000-0000-0000-0000-000000000003', 'newuser@user-admin.test.invalid', '{}', '{}'),
    ('12000000-0000-0000-0000-000000000004', 'other-org-admin@user-admin.test.invalid', '{}', '{}');

insert into public.organisations (id, name, code)
values
    ('22000000-0000-0000-0000-000000000001', 'Fictional Organisation A', 'UA-A'),
    ('22000000-0000-0000-0000-000000000002', 'Fictional Organisation B', 'UA-B');

insert into public.districts (id, organisation_id, name, code)
values
    ('32000000-0000-0000-0000-000000000001', '22000000-0000-0000-0000-000000000001', 'District A1', 'A1'),
    ('32000000-0000-0000-0000-000000000002', '22000000-0000-0000-0000-000000000002', 'District B1', 'B1');

insert into public.user_assignments (user_id, role_id, organisation_id)
select '12000000-0000-0000-0000-000000000001', id, '22000000-0000-0000-0000-000000000001'
from public.roles where code = 'super_admin';

insert into public.user_assignments (user_id, role_id, organisation_id)
select '12000000-0000-0000-0000-000000000004', id, '22000000-0000-0000-0000-000000000002'
from public.roles where code = 'super_admin';

insert into public.user_assignments (user_id, role_id, organisation_id, district_id)
select '12000000-0000-0000-0000-000000000002', id,
       '22000000-0000-0000-0000-000000000001', '32000000-0000-0000-0000-000000000001'
from public.roles where code = 'district_official';

update public.profiles set must_change_password = true
where id = '12000000-0000-0000-0000-000000000003';

-- ---------------------------------------------------------------------------
-- Not signed in (anon)
-- ---------------------------------------------------------------------------

set local role anon;
select extensions.throws_ok(
    $$select public.assign_role('12000000-0000-0000-0000-000000000003', 'member',
        '22000000-0000-0000-0000-000000000001')$$,
    '42501', null,
    'anonymous callers cannot assign roles'
);

-- ---------------------------------------------------------------------------
-- District Official (no users.manage)
-- ---------------------------------------------------------------------------

reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub', '12000000-0000-0000-0000-000000000002', true);
select set_config('request.jwt.claims',
    '{"sub":"12000000-0000-0000-0000-000000000002","role":"authenticated"}', true);

select extensions.ok(
    not public.can_manage_users('22000000-0000-0000-0000-000000000001'),
    'District Official cannot manage users'
);
select extensions.throws_ok(
    $$select public.assign_role('12000000-0000-0000-0000-000000000003', 'district_official',
        '22000000-0000-0000-0000-000000000001', '32000000-0000-0000-0000-000000000001')$$,
    '42501', null,
    'District Official cannot assign roles'
);
select extensions.throws_ok(
    $$select * from public.list_organisation_users('22000000-0000-0000-0000-000000000001')$$,
    '42501', null,
    'District Official cannot list users'
);
select extensions.throws_ok(
    $$update public.profiles set must_change_password = false where id = auth.uid()$$,
    '42501', null,
    'users cannot edit the temporary-password flag directly'
);

-- ---------------------------------------------------------------------------
-- Super Admin of organisation A
-- ---------------------------------------------------------------------------

reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub', '12000000-0000-0000-0000-000000000001', true);
select set_config('request.jwt.claims',
    '{"sub":"12000000-0000-0000-0000-000000000001","role":"authenticated"}', true);

select extensions.ok(
    public.can_manage_users('22000000-0000-0000-0000-000000000001'),
    'Super Admin can manage users in their organisation'
);
select extensions.ok(
    not public.can_manage_users('22000000-0000-0000-0000-000000000002'),
    'Super Admin cannot manage users in another organisation'
);
select extensions.lives_ok(
    $$select public.assign_role('12000000-0000-0000-0000-000000000003', 'district_official',
        '22000000-0000-0000-0000-000000000001', '32000000-0000-0000-0000-000000000001')$$,
    'Super Admin can assign a District Official to a district'
);
select extensions.throws_ok(
    $$select public.assign_role('12000000-0000-0000-0000-000000000003', 'scout_master',
        '22000000-0000-0000-0000-000000000001', '32000000-0000-0000-0000-000000000001')$$,
    '23514', null,
    'assign_role still enforces the role scope level'
);
select extensions.throws_ok(
    $$select public.assign_role('12000000-0000-0000-0000-000000000003', 'district_official',
        '22000000-0000-0000-0000-000000000001', '32000000-0000-0000-0000-000000000002')$$,
    '23503', null,
    'assign_role rejects a district from another organisation'
);
select extensions.throws_ok(
    $$select public.assign_role('12000000-0000-0000-0000-000000000003', 'district_official',
        '22000000-0000-0000-0000-000000000002', '32000000-0000-0000-0000-000000000002')$$,
    '42501', null,
    'Super Admin cannot assign roles in another organisation'
);
select extensions.is(
    (select count(*)::integer
       from public.list_organisation_users('22000000-0000-0000-0000-000000000001')),
    3,
    'Super Admin lists every assignment in their organisation only'
);
select extensions.throws_ok(
    $$select public.revoke_role(
        (select id from public.user_assignments where user_id = auth.uid()))$$,
    '42501', null,
    'an administrator cannot remove their own role'
);
select extensions.lives_ok(
    $$select public.revoke_role(
        (select assignment_id from public.list_organisation_users('22000000-0000-0000-0000-000000000001')
          where user_id = '12000000-0000-0000-0000-000000000003'))$$,
    'Super Admin can revoke a role in their organisation'
);

reset role;
select extensions.results_eq(
    $$select action, actor_user_id from public.audit_events
      where organisation_id = '22000000-0000-0000-0000-000000000001'
      order by occurred_at, action$$,
    $$values
        ('user_assignment.created', '12000000-0000-0000-0000-000000000001'::uuid),
        ('user_assignment.revoked', '12000000-0000-0000-0000-000000000001'::uuid)$$,
    'assign and revoke each write one audit event with the acting admin'
);

-- ---------------------------------------------------------------------------
-- New user completes the temporary-password change
-- ---------------------------------------------------------------------------

set local role authenticated;
select set_config('request.jwt.claim.sub', '12000000-0000-0000-0000-000000000003', true);
select set_config('request.jwt.claims',
    '{"sub":"12000000-0000-0000-0000-000000000003","role":"authenticated"}', true);

select extensions.lives_ok(
    $$select public.complete_password_change()$$,
    'a user can mark their own password change complete'
);
select extensions.is(
    (select must_change_password from public.profiles where id = auth.uid()),
    false,
    'the temporary-password flag is cleared'
);

select * from extensions.finish();
rollback;
