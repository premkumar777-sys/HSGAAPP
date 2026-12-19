begin;

create extension if not exists pgtap with schema extensions;

select extensions.plan(32);

-- Synthetic fixtures only: fictional names, reserved phone-like numbers.
insert into auth.users (id, email, raw_app_meta_data, raw_user_meta_data)
values
    ('14000000-0000-0000-0000-000000000001', 'scoutmaster@members.test.invalid', '{}', '{}'),
    ('14000000-0000-0000-0000-000000000002', 'othermaster@members.test.invalid', '{}', '{}'),
    ('14000000-0000-0000-0000-000000000003', 'state@members.test.invalid', '{}', '{}'),
    ('14000000-0000-0000-0000-000000000004', 'district@members.test.invalid', '{}', '{}'),
    ('14000000-0000-0000-0000-000000000005', 'treasurer@members.test.invalid', '{}', '{}'),
    ('14000000-0000-0000-0000-000000000006', 'memberlogin@members.test.invalid', '{}', '{}');

insert into public.organisations (id, name, code) values
    ('24000000-0000-0000-0000-000000000001', 'Fictional Organisation M', 'MEM-A');

insert into public.districts (id, organisation_id, name, code) values
    ('34000000-0000-0000-0000-000000000001', '24000000-0000-0000-0000-000000000001', 'District M1', 'M1');

insert into public.schools (id, organisation_id, district_id, name, code) values
    ('44000000-0000-0000-0000-000000000001', '24000000-0000-0000-0000-000000000001', '34000000-0000-0000-0000-000000000001', 'School M1-1', 'SM11');

insert into public.units (id, organisation_id, district_id, school_id, name, code, wing) values
    ('54000000-0000-0000-0000-000000000001', '24000000-0000-0000-0000-000000000001', '34000000-0000-0000-0000-000000000001', '44000000-0000-0000-0000-000000000001', 'Unit One', 'U1', 'scouts'),
    ('54000000-0000-0000-0000-000000000002', '24000000-0000-0000-0000-000000000001', '34000000-0000-0000-0000-000000000001', '44000000-0000-0000-0000-000000000001', 'Unit Two', 'U2', 'scouts');

insert into public.user_assignments (user_id, role_id, organisation_id, district_id, school_id, unit_id)
select '14000000-0000-0000-0000-000000000001', id, '24000000-0000-0000-0000-000000000001',
       '34000000-0000-0000-0000-000000000001', '44000000-0000-0000-0000-000000000001',
       '54000000-0000-0000-0000-000000000001'
from public.roles where code = 'scout_master';

insert into public.user_assignments (user_id, role_id, organisation_id, district_id, school_id, unit_id)
select '14000000-0000-0000-0000-000000000002', id, '24000000-0000-0000-0000-000000000001',
       '34000000-0000-0000-0000-000000000001', '44000000-0000-0000-0000-000000000001',
       '54000000-0000-0000-0000-000000000002'
from public.roles where code = 'scout_master';

insert into public.user_assignments (user_id, role_id, organisation_id)
select '14000000-0000-0000-0000-000000000003', id, '24000000-0000-0000-0000-000000000001'
from public.roles where code = 'state_official';

insert into public.user_assignments (user_id, role_id, organisation_id, district_id)
select '14000000-0000-0000-0000-000000000004', id, '24000000-0000-0000-0000-000000000001',
       '34000000-0000-0000-0000-000000000001'
from public.roles where code = 'district_official';

insert into public.user_assignments (user_id, role_id, organisation_id)
select '14000000-0000-0000-0000-000000000005', id, '24000000-0000-0000-0000-000000000001'
from public.roles where code = 'treasurer';

create function pg_temp.act_as(p_user uuid) returns void language sql as $$
    select set_config('request.jwt.claim.sub', p_user::text, true),
           set_config('request.jwt.claims',
               json_build_object('sub', p_user, 'role', 'authenticated')::text, true);
$$;

-- ---------------------------------------------------------------------------
-- Scout Master of Unit One registers members
-- ---------------------------------------------------------------------------

set local role authenticated;
select pg_temp.act_as('14000000-0000-0000-0000-000000000001');

select extensions.throws_ok(
    $$select public.create_member('54000000-0000-0000-0000-000000000001',
        '{"full_name":"Fictional Child A","gender":"male","date_of_birth":"2014-05-01"}',
        '{"guardian_name":"Fictional Parent A","guardian_phone":"90000 00001"}', false)$$,
    '22023', null,
    'registration without recorded consent is refused'
);
select extensions.throws_ok(
    $$select public.create_member('54000000-0000-0000-0000-000000000001',
        '{"full_name":"Fictional Child A","gender":"male","date_of_birth":"2014-05-01"}',
        '{}', true)$$,
    '22023', null,
    'a member under 18 needs guardian name and phone'
);
select extensions.throws_ok(
    $$select public.create_member('54000000-0000-0000-0000-000000000001',
        '{"full_name":"Future Child","gender":"male","date_of_birth":"2999-01-01"}',
        '{"guardian_name":"P","guardian_phone":"9000000001"}', true)$$,
    '22023', null,
    'a date of birth in the future is refused'
);
select extensions.throws_ok(
    $$select public.create_member('54000000-0000-0000-0000-000000000002',
        '{"full_name":"Other Unit Child","gender":"female","date_of_birth":"2014-05-01"}',
        '{"guardian_name":"P","guardian_phone":"9000000001"}', true)$$,
    '42501', null,
    'a Scout Master cannot register members in another unit'
);
select extensions.lives_ok(
    $$select public.create_member('54000000-0000-0000-0000-000000000001',
        '{"full_name":"  Fictional Child A ","gender":"male","date_of_birth":"2014-05-01",
          "class_name":"7","section":"b","academic_year":"2026-27"}',
        '{"guardian_name":"Fictional Parent A","guardian_relationship":"Mother",
          "guardian_phone":"90000 00001","address":"Fictional Street 1"}', true)$$,
    'a Scout Master can register a member in their unit'
);
select extensions.matches(
    (select member_code from public.members where full_name = 'Fictional Child A'),
    '^HSGA-TG-M-[0-9]{6}$',
    'the member receives an HSGA Member ID'
);
select extensions.is(
    (select consent_given_by || '|' || section || '|' || status
       from public.members where full_name = 'Fictional Child A'),
    'guardian|B|active',
    'a minor''s consent is recorded as from the guardian; fields are cleaned'
);
select extensions.lives_ok(
    $$select public.create_member('54000000-0000-0000-0000-000000000001',
        '{"full_name":"Fictional Adult Rover","gender":"female","date_of_birth":"2000-01-01"}',
        '{}', true)$$,
    'an adult member can register without guardian details'
);
select extensions.is(
    (select consent_given_by from public.members where full_name = 'Fictional Adult Rover'),
    'self',
    'an adult''s consent is recorded as their own'
);
select extensions.is(
    (select count(*)::integer from public.members),
    2,
    'the Scout Master sees the members of their unit'
);
select extensions.throws_ok(
    $$select * from public.member_contacts$$,
    '42501', null,
    'contact details cannot be selected directly'
);
select extensions.throws_ok(
    $$insert into public.members (organisation_id, district_id, school_id, unit_id, member_code,
        full_name, gender, date_of_birth, consent_given_by)
      values ('24000000-0000-0000-0000-000000000001', '34000000-0000-0000-0000-000000000001',
        '44000000-0000-0000-0000-000000000001', '54000000-0000-0000-0000-000000000001',
        'FAKE-1', 'Direct Insert', 'male', '2014-01-01', 'self')$$,
    '42501', null,
    'members cannot be inserted directly'
);
select extensions.is(
    public.get_member_contacts((select id from public.members where full_name = 'Fictional Child A')) ->> 'guardian_name',
    'Fictional Parent A',
    'the Scout Master can read contact details through the function'
);
select extensions.lives_ok(
    $$select public.update_member_contacts(
        (select id from public.members where full_name = 'Fictional Child A'),
        '{"guardian_name":"Fictional Parent A","guardian_relationship":"Mother",
          "guardian_phone":"90000 00002","address":"Fictional Street 1"}')$$,
    'the Scout Master can update contact details'
);
select extensions.throws_ok(
    $$select public.update_member_contacts(
        (select id from public.members where full_name = 'Fictional Child A'), '{}')$$,
    '22023', null,
    'guardian details cannot be removed from a minor'
);
select extensions.lives_ok(
    $$select public.update_member(
        (select id from public.members where full_name = 'Fictional Child A'),
        '{"full_name":"Fictional Child A","gender":"male","date_of_birth":"2014-05-01",
          "class_name":"8","section":"B","academic_year":"2026-27"}')$$,
    'the Scout Master can edit a member'
);
select extensions.throws_ok(
    $$select public.update_member(
        (select id from public.members where full_name = 'Fictional Child A'),
        '{"full_name":"Fictional Child A","gender":"male","date_of_birth":"2014-05-01",
          "unit_id":"54000000-0000-0000-0000-000000000002"}')$$,
    '42501', null,
    'a Scout Master cannot transfer a member into a unit they do not manage'
);

-- ---------------------------------------------------------------------------
-- Other scopes
-- ---------------------------------------------------------------------------

select pg_temp.act_as('14000000-0000-0000-0000-000000000002');
select extensions.is(
    (select count(*)::integer from public.members),
    0,
    'a Scout Master of another unit sees none of these members'
);
select extensions.throws_ok(
    $$select public.get_member_contacts(
        '00000000-0000-0000-0000-000000000000'::uuid)$$,
    '42501', null,
    'contact details of an unknown or out-of-scope member are refused'
);

select pg_temp.act_as('14000000-0000-0000-0000-000000000003');
select extensions.is(
    (select count(*)::integer from public.members),
    2,
    'a State Official can see members'
);
select extensions.throws_ok(
    $$select public.get_member_contacts(
        (select id from public.members where full_name = 'Fictional Child A'))$$,
    '42501', null,
    'a State Official cannot read guardian contact details'
);

select pg_temp.act_as('14000000-0000-0000-0000-000000000005');
select extensions.is(
    (select count(*)::integer from public.members),
    0,
    'a Treasurer cannot see member records'
);

select pg_temp.act_as('14000000-0000-0000-0000-000000000004');
select extensions.lives_ok(
    $$select public.update_member(
        (select id from public.members where full_name = 'Fictional Child A'),
        '{"full_name":"Fictional Child A","gender":"male","date_of_birth":"2014-05-01",
          "class_name":"8","section":"B","academic_year":"2026-27",
          "unit_id":"54000000-0000-0000-0000-000000000002"}')$$,
    'a District Official can transfer a member between units in their district'
);
select extensions.is(
    (select unit_id::text from public.members where full_name = 'Fictional Child A'),
    '54000000-0000-0000-0000-000000000002',
    'the transfer moved the member'
);

-- ---------------------------------------------------------------------------
-- Member sign-in link (service role) and self-read
-- ---------------------------------------------------------------------------

select extensions.throws_ok(
    $$select public.link_member_account(
        (select id from public.members where full_name = 'Fictional Adult Rover'),
        '14000000-0000-0000-0000-000000000006', '14000000-0000-0000-0000-000000000004')$$,
    '42501', null,
    'signed-in users cannot call link_member_account'
);

reset role;
set local role service_role;
select extensions.lives_ok(
    $$select public.link_member_account(
        (select id from public.members where full_name = 'Fictional Adult Rover'),
        '14000000-0000-0000-0000-000000000006', '14000000-0000-0000-0000-000000000004')$$,
    'the service role links a member account'
);

reset role;
set local role authenticated;
select pg_temp.act_as('14000000-0000-0000-0000-000000000006');
select extensions.results_eq(
    $$select full_name from public.members$$,
    $$values ('Fictional Adult Rover')$$,
    'a member sees only their own record'
);
select extensions.throws_ok(
    $$select public.get_member_contacts(
        (select id from public.members where full_name = 'Fictional Adult Rover'))$$,
    '42501', null,
    'a member cannot use the staff contact function'
);
select extensions.is(
    (select unit_name || '|' || school_name || '|' || status from public.my_member_record()),
    'Unit One|School M1-1|active',
    'a member can read their own record with unit and school names'
);

select pg_temp.act_as('14000000-0000-0000-0000-000000000001');
select extensions.is(
    (select count(*)::integer from public.my_member_record()),
    0,
    'my_member_record returns nothing for a leader'
);

-- ---------------------------------------------------------------------------
-- Audit trail
-- ---------------------------------------------------------------------------

reset role;
select extensions.results_eq(
    $$select action from public.audit_events
      where organisation_id = '24000000-0000-0000-0000-000000000001'
      order by action collate "C"$$,
    $$values ('member.registered'), ('member.registered'), ('member.transferred'),
             ('member.updated'), ('member_contacts.updated'), ('member_contacts.viewed'),
             ('member_login.created')$$,
    'registrations, edits, transfers, contact views and sign-ins are audited'
);
select extensions.is(
    (select details::text from public.audit_events where action = 'member_contacts.updated'),
    '{"changed_fields": ["guardian_phone"]}',
    'a contact change records field names only, never the values'
);

select * from extensions.finish();
rollback;
