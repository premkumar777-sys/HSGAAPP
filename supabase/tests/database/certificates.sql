begin;

create extension if not exists pgtap with schema extensions;

select extensions.plan(43);

-- Synthetic fixtures only.
insert into auth.users (id, email, raw_app_meta_data, raw_user_meta_data) values
    ('19000000-0000-0000-0000-000000000001', 'sm1@cert.test.invalid', '{}', '{}'),
    ('19000000-0000-0000-0000-000000000002', 'gc2@cert.test.invalid', '{}', '{}'),
    ('19000000-0000-0000-0000-000000000003', 'coord@cert.test.invalid', '{}', '{}'),
    ('19000000-0000-0000-0000-000000000004', 'district@cert.test.invalid', '{}', '{}'),
    ('19000000-0000-0000-0000-000000000005', 'state@cert.test.invalid', '{}', '{}'),
    ('19000000-0000-0000-0000-000000000006', 'admin@cert.test.invalid', '{}', '{}'),
    ('19000000-0000-0000-0000-000000000007', 'member@cert.test.invalid', '{}', '{}');

update public.profiles set display_name = 'Leader One' where id = '19000000-0000-0000-0000-000000000001';
update public.profiles set display_name = 'District Verifier' where id = '19000000-0000-0000-0000-000000000004';
update public.profiles set display_name = 'State Approver' where id = '19000000-0000-0000-0000-000000000005';

insert into public.organisations (id, name, code) values
    ('29000000-0000-0000-0000-000000000001', 'Fictional Organisation C', 'CRT-A');
insert into public.districts (id, organisation_id, name, code) values
    ('39000000-0000-0000-0000-000000000001', '29000000-0000-0000-0000-000000000001', 'District C1', 'C1');
insert into public.schools (id, organisation_id, district_id, name, code) values
    ('49000000-0000-0000-0000-000000000001', '29000000-0000-0000-0000-000000000001',
     '39000000-0000-0000-0000-000000000001', 'School C1-1', 'SC11');
insert into public.units (id, organisation_id, district_id, school_id, name, code, wing) values
    ('59000000-0000-0000-0000-000000000001', '29000000-0000-0000-0000-000000000001', '39000000-0000-0000-0000-000000000001',
     '49000000-0000-0000-0000-000000000001', 'Unit C One', 'CU1', 'scouts'),
    ('59000000-0000-0000-0000-000000000002', '29000000-0000-0000-0000-000000000001', '39000000-0000-0000-0000-000000000001',
     '49000000-0000-0000-0000-000000000001', 'Unit C Two', 'CU2', 'guides');

insert into public.members (id, organisation_id, district_id, school_id, unit_id, member_code,
                            full_name, gender, date_of_birth, consent_given_by, status, user_id) values
    ('69000000-0000-0000-0000-000000000001', '29000000-0000-0000-0000-000000000001', '39000000-0000-0000-0000-000000000001',
     '49000000-0000-0000-0000-000000000001', '59000000-0000-0000-0000-000000000001', 'C-A', 'Member CA', 'male', '2013-01-01',
     'guardian', 'active', '19000000-0000-0000-0000-000000000007'),
    ('69000000-0000-0000-0000-000000000002', '29000000-0000-0000-0000-000000000001', '39000000-0000-0000-0000-000000000001',
     '49000000-0000-0000-0000-000000000001', '59000000-0000-0000-0000-000000000001', 'C-B', 'Member CB', 'male', '2013-01-01',
     'guardian', 'active', null),
    ('69000000-0000-0000-0000-000000000003', '29000000-0000-0000-0000-000000000001', '39000000-0000-0000-0000-000000000001',
     '49000000-0000-0000-0000-000000000001', '59000000-0000-0000-0000-000000000002', 'C-C', 'Member CC', 'female', '2013-01-01',
     'guardian', 'active', null);

create function pg_temp.assign(p_user uuid, p_role text, p_district uuid, p_school uuid, p_unit uuid)
returns void language sql as $$
    insert into public.user_assignments (user_id, role_id, organisation_id, district_id, school_id, unit_id)
    select p_user, id, '29000000-0000-0000-0000-000000000001', p_district, p_school, p_unit
    from public.roles where code = p_role;
$$;
select pg_temp.assign('19000000-0000-0000-0000-000000000001', 'scout_master', '39000000-0000-0000-0000-000000000001',
    '49000000-0000-0000-0000-000000000001', '59000000-0000-0000-0000-000000000001');
select pg_temp.assign('19000000-0000-0000-0000-000000000002', 'guide_captain', '39000000-0000-0000-0000-000000000001',
    '49000000-0000-0000-0000-000000000001', '59000000-0000-0000-0000-000000000002');
select pg_temp.assign('19000000-0000-0000-0000-000000000003', 'school_coordinator', '39000000-0000-0000-0000-000000000001',
    '49000000-0000-0000-0000-000000000001', null);
select pg_temp.assign('19000000-0000-0000-0000-000000000004', 'district_official', '39000000-0000-0000-0000-000000000001', null, null);
select pg_temp.assign('19000000-0000-0000-0000-000000000005', 'state_official', null, null, null);
select pg_temp.assign('19000000-0000-0000-0000-000000000006', 'super_admin', null, null, null);
select pg_temp.assign('19000000-0000-0000-0000-000000000007', 'member', '39000000-0000-0000-0000-000000000001',
    '49000000-0000-0000-0000-000000000001', '59000000-0000-0000-0000-000000000001');

create function pg_temp.act_as(p_user uuid) returns void language sql as $$
    select set_config('request.jwt.claim.sub', p_user::text, true),
           set_config('request.jwt.claims', json_build_object('sub', p_user, 'role', 'authenticated')::text, true);
$$;
create function pg_temp.act_as_anon() returns void language sql as $$
    select set_config('request.jwt.claim.sub', '', true),
           set_config('request.jwt.claims', json_build_object('role', 'anon')::text, true);
$$;
create function pg_temp.level(p_code text) returns uuid language sql as $$
    select id from public.training_levels where organisation_id = '29000000-0000-0000-0000-000000000001' and code = p_code;
$$;
create function pg_temp.cert(p_member uuid, p_level text) returns uuid language sql as $$
    select id from public.certificates where member_id = p_member and level_id = pg_temp.level(p_level) and status <> 'revoked';
$$;

-- Syllabus: Praveshika has two mandatory requirements (one needs approval)
-- and one optional; Komal Pad has one, and its certificate needs no approval.
insert into public.training_requirements (id, organisation_id, level_id, category, title, mandatory, requires_approval) values
    ('79000000-0000-0000-0000-000000000001', '29000000-0000-0000-0000-000000000001', pg_temp.level('PRAVESHIKA'),
     'knots_lashings', 'Cert demo knots', true, false),
    ('79000000-0000-0000-0000-000000000002', '29000000-0000-0000-0000-000000000001', pg_temp.level('PRAVESHIKA'),
     'first_aid', 'Cert demo first aid', true, true),
    ('79000000-0000-0000-0000-000000000003', '29000000-0000-0000-0000-000000000001', pg_temp.level('PRAVESHIKA'),
     'other', 'Cert demo optional', false, false),
    ('79000000-0000-0000-0000-000000000004', '29000000-0000-0000-0000-000000000001', pg_temp.level('KOMAL_PAD'),
     'pioneering', 'Cert demo lashing', true, false);
update public.certificate_templates set requires_approval = false where level_id = pg_temp.level('KOMAL_PAD');

-- A: Praveshika complete. B: one requirement verified but not yet approved. C: Komal Pad complete.
insert into public.member_requirement_progress (member_id, requirement_id, status, completed_on) values
    ('69000000-0000-0000-0000-000000000001', '79000000-0000-0000-0000-000000000001', 'verified', '2026-11-02'),
    ('69000000-0000-0000-0000-000000000001', '79000000-0000-0000-0000-000000000002', 'approved', '2026-11-20'),
    ('69000000-0000-0000-0000-000000000002', '79000000-0000-0000-0000-000000000001', 'verified', '2026-11-02'),
    ('69000000-0000-0000-0000-000000000002', '79000000-0000-0000-0000-000000000002', 'verified', '2026-11-03'),
    ('69000000-0000-0000-0000-000000000003', '79000000-0000-0000-0000-000000000004', 'verified', '2026-12-01'),
    -- C has only the first Praveshika requirement; the other has no record at all.
    ('69000000-0000-0000-0000-000000000003', '79000000-0000-0000-0000-000000000001', 'verified', '2026-11-05');

-- ---------------------------------------------------------------------------
-- Templates
-- ---------------------------------------------------------------------------

select extensions.is(
    (select count(*)::integer from public.certificate_templates where organisation_id = '29000000-0000-0000-0000-000000000001'),
    5,
    'every level gets a certificate template');
insert into public.training_levels (organisation_id, code, name, sequence)
values ('29000000-0000-0000-0000-000000000001', 'EXTRA_LEVEL', 'Extra Level', 9);
select extensions.is(
    (select title from public.certificate_templates where level_id = pg_temp.level('EXTRA_LEVEL')),
    'Extra Level Certificate',
    'a new level gets one too');

set local role authenticated;

select pg_temp.act_as('19000000-0000-0000-0000-000000000001');
select extensions.throws_ok(
    $$select public.save_certificate_template(
        (select id from public.certificate_templates where level_id = pg_temp.level('PRAVESHIKA')),
        '{"title": "Sneaky", "body": "{member_name} did it"}')$$,
    '42501', null, 'a scout master cannot change templates');

select pg_temp.act_as('19000000-0000-0000-0000-000000000006');
select extensions.throws_ok(
    $$select public.save_certificate_template(
        (select id from public.certificate_templates where level_id = pg_temp.level('PRAVESHIKA')),
        '{"title": "Praveshika Certificate", "body": "Certified that the member completed the level"}')$$,
    '22023', null, 'the wording must name the member');
select extensions.lives_ok(
    $$select public.save_certificate_template(
        (select id from public.certificate_templates where level_id = pg_temp.level('PRAVESHIKA')),
        '{"title": "Praveshika Certificate", "body": "This certifies that {member_name} of {school_name} completed {level_name} on {completion_date}.", "signatory_name": "Fictional Commissioner", "signatory_designation": "State Commissioner"}')$$,
    'the super admin edits the wording and signatory');

-- ---------------------------------------------------------------------------
-- Recommendation
-- ---------------------------------------------------------------------------

select pg_temp.act_as('19000000-0000-0000-0000-000000000001');
select extensions.throws_ok(
    $$select public.recommend_certificate('69000000-0000-0000-0000-000000000002', pg_temp.level('PRAVESHIKA'))$$,
    '22023', null, 'a member is not eligible until approvals are done');
select extensions.throws_ok(
    $$select public.recommend_certificate('69000000-0000-0000-0000-000000000001', pg_temp.level('KOMAL_PAD'))$$,
    '22023', null, 'nor for a level with nothing recorded');
select extensions.throws_ok(
    $$select public.recommend_certificate('69000000-0000-0000-0000-000000000003', pg_temp.level('KOMAL_PAD'))$$,
    '42501', null, 'a scout master cannot recommend a member of another unit');
select extensions.ok(
    public.recommend_certificate('69000000-0000-0000-0000-000000000001', pg_temp.level('PRAVESHIKA'), 'Ready') is not null,
    'the scout master recommends a member who completed the level');
select extensions.results_eq(
    $$select status, completion_date, recommended_by_name from public.certificates$$,
    $$values ('recommended'::text, '2026-11-20'::date, 'Leader One'::text)$$,
    'the completion date is the latest mandatory completion');
select extensions.throws_ok(
    $$select public.recommend_certificate('69000000-0000-0000-0000-000000000001', pg_temp.level('PRAVESHIKA'))$$,
    '22023', null, 'a member cannot be recommended twice for a level');

select pg_temp.act_as('19000000-0000-0000-0000-000000000002');
select extensions.throws_ok(
    $$select public.recommend_certificate('69000000-0000-0000-0000-000000000003', pg_temp.level('PRAVESHIKA'))$$,
    '22023', null, 'a requirement with no record at all counts as not done');

select pg_temp.act_as('19000000-0000-0000-0000-000000000004');
select extensions.throws_ok(
    $$select public.recommend_certificate('69000000-0000-0000-0000-000000000003', pg_temp.level('KOMAL_PAD'))$$,
    '42501', null, 'a district official does not recommend');

select pg_temp.act_as('19000000-0000-0000-0000-000000000002');
select extensions.is((select count(*)::integer from public.certificates), 0,
    'a leader of another unit cannot see the certificate');
select pg_temp.act_as('19000000-0000-0000-0000-000000000007');
select extensions.is((select count(*)::integer from public.certificates), 1, 'the member sees their own');

-- ---------------------------------------------------------------------------
-- Verification, rework and approval
-- ---------------------------------------------------------------------------

select pg_temp.act_as('19000000-0000-0000-0000-000000000003');
select extensions.throws_ok(
    $$select public.decide_certificate(pg_temp.cert('69000000-0000-0000-0000-000000000001', 'PRAVESHIKA'), 'verified')$$,
    '42501', null, 'a school coordinator cannot verify');

select pg_temp.act_as('19000000-0000-0000-0000-000000000004');
select extensions.results_eq(
    $$select step, level_name, recommended_by_name, recommendation_note from public.certificate_queue()$$,
    $$values ('verify'::text, 'Praveshika'::text, 'Leader One'::text, 'Ready'::text)$$,
    'the district''s queue lists the recommendation');
select extensions.throws_ok(
    $$select public.decide_certificate(pg_temp.cert('69000000-0000-0000-0000-000000000001', 'PRAVESHIKA'), 'issued')$$,
    '22023', null, 'a certificate that needs approval cannot be issued at verification');
select extensions.throws_ok(
    $$select public.decide_certificate(pg_temp.cert('69000000-0000-0000-0000-000000000001', 'PRAVESHIKA'), 'rework', 'no')$$,
    '22023', null, 'sending back needs a reason');
select extensions.is(
    public.decide_certificate(pg_temp.cert('69000000-0000-0000-0000-000000000001', 'PRAVESHIKA'), 'rework', 'Attach the camp log first'),
    'rework', 'the district sends it back');

select pg_temp.act_as('19000000-0000-0000-0000-000000000001');
select public.recommend_certificate('69000000-0000-0000-0000-000000000001', pg_temp.level('PRAVESHIKA'), 'Camp log done');
select extensions.results_eq(
    $$select status, decision_note, recommendation_note from public.certificates$$,
    $$values ('recommended'::text, null::text, 'Camp log done'::text)$$,
    'the leader recommends again');

select pg_temp.act_as('19000000-0000-0000-0000-000000000004');
select extensions.is(
    public.decide_certificate(pg_temp.cert('69000000-0000-0000-0000-000000000001', 'PRAVESHIKA'), 'verified'),
    'verified', 'the district verifies');

select pg_temp.act_as('19000000-0000-0000-0000-000000000005');
select extensions.results_eq(
    $$select step, verified_by_name from public.certificate_queue()$$,
    $$values ('approve'::text, 'District Verifier'::text)$$,
    'the state''s queue lists it for approval');
select extensions.is(
    public.decide_certificate(pg_temp.cert('69000000-0000-0000-0000-000000000001', 'PRAVESHIKA'), 'issued'),
    'issued', 'the state approves, which issues it');
select extensions.ok(
    (select certificate_number ~ '^HSGA-TG-C-[0-9]{4}-[0-9]{6}$' and char_length(verification_token) = 24
            and issued_on = (now() at time zone 'Asia/Kolkata')::date
     from public.certificates where member_id = '69000000-0000-0000-0000-000000000001'),
    'it gets a certificate number, a QR token and an issue date');
select extensions.is(
    (select snapshot ->> 'body' from public.certificates where member_id = '69000000-0000-0000-0000-000000000001'),
    'This certifies that Member CA of School C1-1 completed Praveshika on 20 November 2026.',
    'the wording is filled in from the member''s records');

-- ---------------------------------------------------------------------------
-- Public verification
-- ---------------------------------------------------------------------------

reset role;
update public.members set full_name = 'Member CA Renamed' where id = '69000000-0000-0000-0000-000000000001';
select set_config('test.token', (select verification_token from public.certificates
                                 where member_id = '69000000-0000-0000-0000-000000000001'), true);

set local role anon;
select pg_temp.act_as_anon();
select extensions.results_eq(
    $$select status, member_name, level_name, replaced from public.verify_certificate(current_setting('test.token'))$$,
    $$values ('issued'::text, 'Member CA'::text, 'Praveshika'::text, false)$$,
    'anyone with the QR token sees the issued certificate as printed, even after later edits');
select extensions.is(
    (select count(*)::integer from public.verify_certificate('not-a-real-token-value-123')),
    0, 'an unknown token finds nothing');
select extensions.throws_ok(
    $$select count(*) from public.certificates$$,
    '42501', null, 'the public cannot read the certificates table');
select extensions.throws_ok(
    $$select public.certificate_queue()$$,
    '42501', null, 'nor call the workflow functions');

-- ---------------------------------------------------------------------------
-- Separation of duties, re-checks, and direct issue
-- ---------------------------------------------------------------------------

set local role authenticated;
select pg_temp.act_as('19000000-0000-0000-0000-000000000006');
select public.recommend_certificate('69000000-0000-0000-0000-000000000003', pg_temp.level('KOMAL_PAD'));
select extensions.throws_ok(
    $$select public.decide_certificate(pg_temp.cert('69000000-0000-0000-0000-000000000003', 'KOMAL_PAD'), 'issued')$$,
    '42501', null, 'nobody verifies their own recommendation');

reset role;
insert into public.training_requirements (organisation_id, level_id, category, title)
values ('29000000-0000-0000-0000-000000000001', pg_temp.level('KOMAL_PAD'), 'hikes', 'Cert demo new hike');
set local role authenticated;
select pg_temp.act_as('19000000-0000-0000-0000-000000000004');
select extensions.throws_ok(
    $$select public.decide_certificate(pg_temp.cert('69000000-0000-0000-0000-000000000003', 'KOMAL_PAD'), 'issued')$$,
    '22023', null, 'eligibility is checked again at verification');

reset role;
update public.training_requirements set active = false where title = 'Cert demo new hike';
set local role authenticated;
select pg_temp.act_as('19000000-0000-0000-0000-000000000004');
select extensions.is(
    public.decide_certificate(pg_temp.cert('69000000-0000-0000-0000-000000000003', 'KOMAL_PAD'), 'issued'),
    'issued', 'without state approval in the template, verifying issues it');

-- ---------------------------------------------------------------------------
-- Revoke and reissue
-- ---------------------------------------------------------------------------

select extensions.throws_ok(
    $$select public.revoke_certificate(pg_temp.cert('69000000-0000-0000-0000-000000000003', 'KOMAL_PAD'), 'Issued in error')$$,
    '42501', null, 'a district official cannot revoke');

select pg_temp.act_as('19000000-0000-0000-0000-000000000005');
select extensions.throws_ok(
    $$select public.revoke_certificate(pg_temp.cert('69000000-0000-0000-0000-000000000003', 'KOMAL_PAD'), 'no')$$,
    '22023', null, 'revoking needs a reason');
select extensions.lives_ok(
    $$select public.revoke_certificate(pg_temp.cert('69000000-0000-0000-0000-000000000003', 'KOMAL_PAD'), 'Issued in error')$$,
    'the state official revokes it');
select extensions.throws_ok(
    $$select public.reissue_certificate(
        (select id from public.certificates where member_id = '69000000-0000-0000-0000-000000000003'), 'Name corrected')$$,
    '22023', null, 'a revoked certificate cannot be reissued');

select extensions.throws_ok(
    $$select public.reissue_certificate(pg_temp.cert('69000000-0000-0000-0000-000000000001', 'PRAVESHIKA'), '')$$,
    '22023', null, 'reissuing needs a reason');
select extensions.ok(
    public.reissue_certificate(pg_temp.cert('69000000-0000-0000-0000-000000000001', 'PRAVESHIKA'), 'Name corrected')
        is not null,
    'the state official reissues a certificate');
select extensions.results_eq(
    $$select status, revocation_reason, snapshot ->> 'member_name', replaces_id is not null
      from public.certificates where member_id = '69000000-0000-0000-0000-000000000001' order by status$$,
    $$values ('issued'::text, null::text, 'Member CA Renamed'::text, true),
             ('revoked', 'Reissued: Name corrected', 'Member CA', false)$$,
    'the original is kept as revoked; the new one uses the corrected name');
select extensions.ok(
    (select count(distinct certificate_number) = 2 and count(distinct verification_token) = 2
     from public.certificates where member_id = '69000000-0000-0000-0000-000000000001'),
    'the reissued certificate has a new number and QR token');

set local role anon;
select pg_temp.act_as_anon();
select extensions.results_eq(
    $$select status, replaced, revoked_on is not null from public.verify_certificate(current_setting('test.token'))$$,
    $$values ('revoked'::text, true, true)$$,
    'the old QR code now shows revoked and replaced');

-- ---------------------------------------------------------------------------
-- Audit trail
-- ---------------------------------------------------------------------------

reset role;
select extensions.results_eq(
    $$select action, count(*)::integer from public.audit_events
      where organisation_id = '29000000-0000-0000-0000-000000000001' and action like 'certificate%'
      group by action order by action collate "C"$$,
    $$values ('certificate.issued'::text, 2), ('certificate.recommended', 3), ('certificate.reissued', 1),
             ('certificate.revoked', 2), ('certificate.rework', 1), ('certificate.verified', 1),
             ('certificate_template.updated', 1)$$,
    'every step is audited');

select * from extensions.finish();
rollback;
