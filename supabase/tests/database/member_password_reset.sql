begin;

create extension if not exists pgtap with schema extensions;

select extensions.plan(9);

-- Synthetic fixtures only.
insert into auth.users (id, email, raw_app_meta_data, raw_user_meta_data) values
    ('19000000-0000-0000-0000-000000000001', 'leader@reset.test.invalid', '{}', '{}'),
    ('19000000-0000-0000-0000-000000000002', 'r-a@members.hsga-tg.invalid', '{}', '{}');

insert into public.organisations (id, name, code) values
    ('29000000-0000-0000-0000-000000000001', 'Fictional Organisation R', 'RST-A');
insert into public.districts (id, organisation_id, name, code) values
    ('39000000-0000-0000-0000-000000000001', '29000000-0000-0000-0000-000000000001', 'District R1', 'R1');
insert into public.schools (id, organisation_id, district_id, name, code) values
    ('49000000-0000-0000-0000-000000000001', '29000000-0000-0000-0000-000000000001',
     '39000000-0000-0000-0000-000000000001', 'School R1-1', 'SR11');
insert into public.units (id, organisation_id, district_id, school_id, name, code, wing) values
    ('59000000-0000-0000-0000-000000000001', '29000000-0000-0000-0000-000000000001', '39000000-0000-0000-0000-000000000001',
     '49000000-0000-0000-0000-000000000001', 'Unit R One', 'RU1', 'scouts');
insert into public.members (id, organisation_id, district_id, school_id, unit_id, member_code,
                            full_name, gender, date_of_birth, consent_given_by, status, user_id) values
    ('69000000-0000-0000-0000-000000000001', '29000000-0000-0000-0000-000000000001', '39000000-0000-0000-0000-000000000001',
     '49000000-0000-0000-0000-000000000001', '59000000-0000-0000-0000-000000000001', 'R-A', 'Member RA', 'male',
     '2013-01-01', 'guardian', 'active', '19000000-0000-0000-0000-000000000002'),
    ('69000000-0000-0000-0000-000000000002', '29000000-0000-0000-0000-000000000001', '39000000-0000-0000-0000-000000000001',
     '49000000-0000-0000-0000-000000000001', '59000000-0000-0000-0000-000000000001', 'R-B', 'Member RB', 'female',
     '2013-01-01', 'guardian', 'active', null);

insert into auth.sessions (id, user_id, created_at, updated_at)
values ('79000000-0000-0000-0000-000000000001', '19000000-0000-0000-0000-000000000002', now(), now());

-- ---------------------------------------------------------------------------
-- Privileges
-- ---------------------------------------------------------------------------

select ok(not has_function_privilege('authenticated', 'public.prepare_member_password_reset(uuid, uuid)', 'execute')
      and not has_function_privilege('anon', 'public.prepare_member_password_reset(uuid, uuid)', 'execute'),
    'only the server (service role) may reset a member password');
select ok(has_function_privilege('service_role', 'public.prepare_member_password_reset(uuid, uuid)', 'execute'),
    'the server may call it');

-- ---------------------------------------------------------------------------
-- Resetting
-- ---------------------------------------------------------------------------

set local role service_role;

select is(public.prepare_member_password_reset('69000000-0000-0000-0000-000000000001',
                                               '19000000-0000-0000-0000-000000000001')::text,
    '19000000-0000-0000-0000-000000000002', 'returns the member''s account');
select throws_ok($$select public.prepare_member_password_reset('69000000-0000-0000-0000-000000000002',
                                                                 '19000000-0000-0000-0000-000000000001')$$,
    '22023', 'This member has no app sign-in yet', 'members without a sign-in cannot be reset');
select throws_ok($$select public.prepare_member_password_reset('69000000-0000-0000-0000-0000000000ff',
                                                                 '19000000-0000-0000-0000-000000000001')$$,
    '22023', 'Member not found', 'unknown members are refused');

reset role;

select ok((select must_change_password from public.profiles where id = '19000000-0000-0000-0000-000000000002'),
    'the member must choose a new password at the next sign-in');
select ok(not exists (select 1 from auth.sessions where user_id = '19000000-0000-0000-0000-000000000002'),
    'the member is signed out everywhere');
select is((select count(*)::integer from public.audit_events
           where action = 'member_login.password_reset' and entity_id = '69000000-0000-0000-0000-000000000001'
             and actor_user_id = '19000000-0000-0000-0000-000000000001'), 1,
    'the reset is audited as the leader who asked');
select is((select details ->> 'user_id' from public.audit_events where action = 'member_login.password_reset'),
    '19000000-0000-0000-0000-000000000002', 'the audit names the account, not the password');

select * from extensions.finish();
rollback;
