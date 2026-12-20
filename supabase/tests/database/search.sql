begin;

create extension if not exists pgtap with schema extensions;

select extensions.plan(30);

-- Synthetic fixtures only.
insert into auth.users (id, email, raw_app_meta_data, raw_user_meta_data) values
    ('1e000000-0000-0000-0000-000000000001', 'admin@search.test.invalid', '{}', '{}'),
    ('1e000000-0000-0000-0000-000000000002', 'district-one@search.test.invalid', '{}', '{}'),
    ('1e000000-0000-0000-0000-000000000003', 'leader-one@search.test.invalid', '{}', '{}'),
    ('1e000000-0000-0000-0000-000000000004', 'leader-two@search.test.invalid', '{}', '{}'),
    ('1e000000-0000-0000-0000-000000000005', 'district-two@search.test.invalid', '{}', '{}'),
    ('1e000000-0000-0000-0000-000000000006', 'secretary@search.test.invalid', '{}', '{}'),
    ('1e000000-0000-0000-0000-000000000007', 'state@search.test.invalid', '{}', '{}');

update public.profiles set display_name = 'Zephyr Leader One' where id = '1e000000-0000-0000-0000-000000000003';
update public.profiles set display_name = 'Zephyr Leader Two' where id = '1e000000-0000-0000-0000-000000000004';

insert into public.organisations (id, name, code) values
    ('2e000000-0000-0000-0000-000000000001', 'Fictional Organisation Search', 'SRC');
insert into public.districts (id, organisation_id, name, code) values
    ('3e000000-0000-0000-0000-000000000001', '2e000000-0000-0000-0000-000000000001', 'District Search One', 'DS1'),
    ('3e000000-0000-0000-0000-000000000002', '2e000000-0000-0000-0000-000000000001', 'District Search Two', 'DS2');
insert into public.schools (id, organisation_id, district_id, name, code, hsgauid) values
    ('4e000000-0000-0000-0000-000000000001', '2e000000-0000-0000-0000-000000000001',
     '3e000000-0000-0000-0000-000000000001', 'Quokka Valley School', 'QS1', 'ZZ-UID-0001'),
    ('4e000000-0000-0000-0000-000000000002', '2e000000-0000-0000-0000-000000000001',
     '3e000000-0000-0000-0000-000000000002', 'Quokka Hill School', 'QS2', 'ZZ-UID-0002');
insert into public.units (id, organisation_id, district_id, school_id, name, code, wing) values
    ('5e000000-0000-0000-0000-000000000001', '2e000000-0000-0000-0000-000000000001', '3e000000-0000-0000-0000-000000000001',
     '4e000000-0000-0000-0000-000000000001', 'Quokka Troop', 'QT1', 'scouts'),
    ('5e000000-0000-0000-0000-000000000002', '2e000000-0000-0000-0000-000000000001', '3e000000-0000-0000-0000-000000000001',
     '4e000000-0000-0000-0000-000000000001', 'Quokka Company', 'QC1', 'guides'),
    ('5e000000-0000-0000-0000-000000000003', '2e000000-0000-0000-0000-000000000001', '3e000000-0000-0000-0000-000000000002',
     '4e000000-0000-0000-0000-000000000002', 'Quokka Hill Troop', 'QT2', 'scouts');
insert into public.members (id, organisation_id, district_id, school_id, unit_id, member_code,
                            full_name, gender, date_of_birth, consent_given_by, status, joined_on) values
    ('6e000000-0000-0000-0000-000000000001', '2e000000-0000-0000-0000-000000000001', '3e000000-0000-0000-0000-000000000001',
     '4e000000-0000-0000-0000-000000000001', '5e000000-0000-0000-0000-000000000001', 'ZZ-M-000001', 'Xylo Scout Kiran',
     'male', '2013-01-01', 'guardian', 'active', '2026-06-15'),
    ('6e000000-0000-0000-0000-000000000002', '2e000000-0000-0000-0000-000000000001', '3e000000-0000-0000-0000-000000000001',
     '4e000000-0000-0000-0000-000000000001', '5e000000-0000-0000-0000-000000000002', 'ZZ-M-000002', 'Xylo Guide Kirti',
     'female', '2013-01-01', 'guardian', 'active', '2026-06-15'),
    ('6e000000-0000-0000-0000-000000000003', '2e000000-0000-0000-0000-000000000001', '3e000000-0000-0000-0000-000000000002',
     '4e000000-0000-0000-0000-000000000002', '5e000000-0000-0000-0000-000000000003', 'ZZ-M-000003', 'Xylo Scout Kishore',
     'male', '2013-01-01', 'guardian', 'active', '2026-06-15'),
    ('6e000000-0000-0000-0000-000000000004', '2e000000-0000-0000-0000-000000000001', '3e000000-0000-0000-0000-000000000001',
     '4e000000-0000-0000-0000-000000000001', '5e000000-0000-0000-0000-000000000001', 'ZZ-M-000004', 'Xylo 100%_Odd',
     'male', '2013-01-01', 'guardian', 'active', '2026-06-15');

insert into public.user_assignments (user_id, role_id, organisation_id, district_id, school_id, unit_id)
select u.id, r.id, '2e000000-0000-0000-0000-000000000001', u.district, u.school, u.unit
from (values
    ('1e000000-0000-0000-0000-000000000001'::uuid, 'super_admin', null::uuid, null::uuid, null::uuid),
    ('1e000000-0000-0000-0000-000000000002'::uuid, 'district_official', '3e000000-0000-0000-0000-000000000001'::uuid, null, null),
    ('1e000000-0000-0000-0000-000000000003'::uuid, 'scout_master', '3e000000-0000-0000-0000-000000000001'::uuid,
     '4e000000-0000-0000-0000-000000000001'::uuid, '5e000000-0000-0000-0000-000000000001'::uuid),
    ('1e000000-0000-0000-0000-000000000004'::uuid, 'scout_master', '3e000000-0000-0000-0000-000000000002'::uuid,
     '4e000000-0000-0000-0000-000000000002'::uuid, '5e000000-0000-0000-0000-000000000003'::uuid),
    ('1e000000-0000-0000-0000-000000000005'::uuid, 'district_official', '3e000000-0000-0000-0000-000000000002'::uuid, null, null),
    ('1e000000-0000-0000-0000-000000000006'::uuid, 'secretary', null, null, null),
    ('1e000000-0000-0000-0000-000000000007'::uuid, 'state_official', null, null, null)
) as u (id, role, district, school, unit)
join public.roles as r on r.code = u.role;

-- History fixtures for Kiran: a transfer, attendance, training, a certificate
-- and a restricted document.
insert into public.audit_events (actor_user_id, organisation_id, action, entity_type, entity_id, occurred_at, details)
values ('1e000000-0000-0000-0000-000000000001', '2e000000-0000-0000-0000-000000000001', 'member.transferred', 'member',
        '6e000000-0000-0000-0000-000000000001', '2026-09-01 10:00+05:30',
        jsonb_build_object('old', jsonb_build_object('unit_id', '5e000000-0000-0000-0000-000000000002'),
                           'new', jsonb_build_object('unit_id', '5e000000-0000-0000-0000-000000000001')));

insert into public.attendance_sessions (id, organisation_id, district_id, school_id, unit_id, session_date, title, geofence_result)
values
    ('7e000000-0000-0000-0000-000000000001', '2e000000-0000-0000-0000-000000000001', '3e000000-0000-0000-0000-000000000001',
     '4e000000-0000-0000-0000-000000000001', '5e000000-0000-0000-0000-000000000001', '2026-10-03', 'Meeting', 'inside'),
    ('7e000000-0000-0000-0000-000000000002', '2e000000-0000-0000-0000-000000000001', '3e000000-0000-0000-0000-000000000001',
     '4e000000-0000-0000-0000-000000000001', '5e000000-0000-0000-0000-000000000001', '2026-10-10', 'Meeting', 'inside'),
    ('7e000000-0000-0000-0000-000000000003', '2e000000-0000-0000-0000-000000000001', '3e000000-0000-0000-0000-000000000001',
     '4e000000-0000-0000-0000-000000000001', '5e000000-0000-0000-0000-000000000001', '2026-10-17', 'Meeting', 'inside');
insert into public.attendance_records (session_id, member_id, status) values
    ('7e000000-0000-0000-0000-000000000001', '6e000000-0000-0000-0000-000000000001', 'present'),
    ('7e000000-0000-0000-0000-000000000002', '6e000000-0000-0000-0000-000000000001', 'present'),
    ('7e000000-0000-0000-0000-000000000003', '6e000000-0000-0000-0000-000000000001', 'leave');

insert into public.training_levels (id, organisation_id, code, name, sequence) values
    ('8e000000-0000-0000-0000-000000000001', '2e000000-0000-0000-0000-000000000001', 'ZZ_LEVEL', 'Zeta Level', 1);
insert into public.training_requirements (id, organisation_id, level_id, category, title) values
    ('9e000000-0000-0000-0000-000000000001', '2e000000-0000-0000-0000-000000000001', '8e000000-0000-0000-0000-000000000001', 'knots_lashings', 'Reef knot'),
    ('9e000000-0000-0000-0000-000000000002', '2e000000-0000-0000-0000-000000000001', '8e000000-0000-0000-0000-000000000001', 'knots_lashings', 'Sheet bend');
insert into public.member_requirement_progress (member_id, requirement_id, status, completed_on) values
    ('6e000000-0000-0000-0000-000000000001', '9e000000-0000-0000-0000-000000000001', 'approved', '2026-11-01');

insert into public.certificates (organisation_id, member_id, level_id, status, completion_date,
                                 certificate_number, verification_token, issued_on, snapshot)
values ('2e000000-0000-0000-0000-000000000001', '6e000000-0000-0000-0000-000000000001', '8e000000-0000-0000-0000-000000000001',
        'issued', '2026-11-20', 'ZZCERT-2026-0042', 'zz-token-search-test', '2026-11-25', '{}');

insert into public.documents (organisation_id, owner_type, member_id, type_code, title, sensitive, status, created_at)
values ('2e000000-0000-0000-0000-000000000001', 'member', '6e000000-0000-0000-0000-000000000001',
        'member_medical_fitness', 'Secret clinic note', true, 'active', '2026-11-30 09:00+05:30');

create function pg_temp.act_as(p_user uuid) returns void language sql as $$
    select set_config('request.jwt.claim.sub', p_user::text, true),
           set_config('request.jwt.claims', json_build_object('sub', p_user, 'role', 'authenticated')::text, true);
$$;
create function pg_temp.found(p_query text, p_kind text) returns bigint language sql as $$
    select count(*) from public.global_search(p_query, 10) where kind = p_kind;
$$;
grant execute on function pg_temp.found(text, text) to authenticated;

set local role authenticated;

-- Search: basics ----------------------------------------------------------------

select pg_temp.act_as('1e000000-0000-0000-0000-000000000001');
select extensions.is((select count(*) from public.global_search('x')), 0::bigint, 'one character finds nothing');
select extensions.is(pg_temp.found('xylo', 'member'), 4::bigint, 'the Super Admin finds members by name');
select extensions.is((select title from public.global_search('zz-m-000003') limit 1), 'Xylo Scout Kishore',
    'and by Member ID, in any case');
select extensions.is((select title from public.global_search('ZZ-M-00000', 10) where kind = 'member' limit 1),
    'Xylo 100%_Odd', 'more members by part of the ID');
select extensions.is(pg_temp.found('100%_', 'member'), 1::bigint, 'typed % and _ match only themselves');
select extensions.is(pg_temp.found('1%0', 'member'), 0::bigint, 'and are not wildcards');
select extensions.is(pg_temp.found('zz-uid-0002', 'school'), 1::bigint, 'schools by HSGA UID');
select extensions.is(pg_temp.found('quokka company', 'unit'), 1::bigint, 'units by name');
select extensions.is(pg_temp.found('zephyr', 'leader'), 2::bigint, 'leaders by name');
select extensions.is((select subtitle from public.global_search('zzcert-2026-0042') where kind = 'certificate'),
    'Xylo Scout Kiran · Zeta Level', 'certificates by number, with the member and level');
select extensions.is((select count(*) from public.global_search('xylo', 2) where kind = 'member'), 2::bigint,
    'results are limited per kind');

-- Search: scope ---------------------------------------------------------------

select pg_temp.act_as('1e000000-0000-0000-0000-000000000003');
select extensions.is(pg_temp.found('xylo', 'member'), 2::bigint, 'a unit leader finds only their unit''s members');
select extensions.is(pg_temp.found('kishore', 'member'), 0::bigint, 'not a member in another district');
select extensions.is(pg_temp.found('zzcert', 'certificate'), 1::bigint, 'and their member''s certificate');
select extensions.is(pg_temp.found('zephyr', 'leader'), 1::bigint, 'and only leaders in their own unit (themselves)');

select pg_temp.act_as('1e000000-0000-0000-0000-000000000005');
select extensions.is(pg_temp.found('xylo', 'member'), 1::bigint, 'another district''s official finds only their district');
select extensions.is(pg_temp.found('zzcert', 'certificate'), 0::bigint, 'and not certificates outside it');
select extensions.is(pg_temp.found('quokka valley', 'school'), 0::bigint, 'nor schools outside it');
select extensions.is((select title from public.global_search('zephyr') where kind = 'leader'), 'Zephyr Leader Two',
    'only leaders in their district');

select pg_temp.act_as('1e000000-0000-0000-0000-000000000006');
select extensions.is(pg_temp.found('xylo', 'member'), 0::bigint, 'the Secretary (no member access) finds no members');
select extensions.is(pg_temp.found('quokka', 'school'), 2::bigint, 'but finds schools');

select pg_temp.act_as('1e000000-0000-0000-0000-000000000007');
select extensions.is(pg_temp.found('xylo', 'member'), 4::bigint, 'a State Official finds members statewide');

-- Member history ------------------------------------------------------------------

select pg_temp.act_as('1e000000-0000-0000-0000-000000000003');
select extensions.is(
    (select array_agg(kind || ': ' || title || coalesce(' — ' || detail, '') order by occurred_on desc, (title = 'Joined HSGA'), kind, title)
     from public.member_history('6e000000-0000-0000-0000-000000000001')),
    array[
        'document: Document added: Medical fitness certificate',
        'certificate: Certificate: Zeta Level — ZZCERT-2026-0042',
        'training: Zeta Level — 1 of 2 requirements approved',
        'attendance: Attendance 2026–27 — 2 of 3 meetings present, 1 on leave',
        'membership: Transferred — Quokka Company, Quokka Valley School → Quokka Troop, Quokka Valley School',
        'membership: Joined HSGA — ZZ-M-000001 · Quokka Company, Quokka Valley School'
    ],
    'the unit leader sees the whole timeline, joining in the unit the member started in');
select extensions.is(
    (select count(*) from public.member_history('6e000000-0000-0000-0000-000000000001')
     where title || coalesce(detail, '') like '%Secret clinic%'),
    0::bigint, 'a restricted document''s title is never shown');

select pg_temp.act_as('1e000000-0000-0000-0000-000000000005');
select extensions.throws_ok($$select * from public.member_history('6e000000-0000-0000-0000-000000000001')$$,
    '42501', null, 'another district cannot read the history');
select pg_temp.act_as('1e000000-0000-0000-0000-000000000006');
select extensions.throws_ok($$select * from public.member_history('6e000000-0000-0000-0000-000000000001')$$,
    '42501', null, 'nor can a role without member access');

reset role;
-- A role that reads members but not attendance or training sees only membership.
create temp table pg_temp.removed as
select rp.* from public.role_permissions as rp
join public.roles as r on r.id = rp.role_id join public.permissions as p on p.id = rp.permission_id
where r.code = 'state_official' and p.code in ('attendance.read', 'training.read', 'certificates.read', 'documents.read');
delete from public.role_permissions as rp using pg_temp.removed as x
where rp.role_id = x.role_id and rp.permission_id = x.permission_id;
set local role authenticated;
select pg_temp.act_as('1e000000-0000-0000-0000-000000000007');
select extensions.is(
    (select array_agg(distinct kind) from public.member_history('6e000000-0000-0000-0000-000000000001')),
    array['membership'], 'each part of the history needs its own permission');

-- Not for signed-out callers.
reset role;
set local role anon;
select extensions.throws_ok($$select * from public.global_search('xylo')$$, '42501', null, 'search is not open to anon');
select extensions.throws_ok($$select * from public.member_history('6e000000-0000-0000-0000-000000000001')$$,
    '42501', null, 'nor the history');
reset role;

-- Deactivated users find nothing.
update auth.users set banned_until = 'infinity' where id = '1e000000-0000-0000-0000-000000000002';
set local role authenticated;
select pg_temp.act_as('1e000000-0000-0000-0000-000000000002');
select extensions.throws_ok($$select * from public.global_search('xylo')$$, '42501', null, 'a deactivated user cannot search');

select * from extensions.finish();
rollback;
