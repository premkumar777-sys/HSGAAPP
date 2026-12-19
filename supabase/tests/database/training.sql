begin;

create extension if not exists pgtap with schema extensions;

select extensions.plan(44);

-- Synthetic fixtures only.
insert into auth.users (id, email, raw_app_meta_data, raw_user_meta_data) values
    ('18000000-0000-0000-0000-000000000001', 'sm1@training.test.invalid', '{}', '{}'),
    ('18000000-0000-0000-0000-000000000002', 'sm2@training.test.invalid', '{}', '{}'),
    ('18000000-0000-0000-0000-000000000003', 'coord@training.test.invalid', '{}', '{}'),
    ('18000000-0000-0000-0000-000000000004', 'district@training.test.invalid', '{}', '{}'),
    ('18000000-0000-0000-0000-000000000005', 'state@training.test.invalid', '{}', '{}'),
    ('18000000-0000-0000-0000-000000000006', 'admin@training.test.invalid', '{}', '{}'),
    ('18000000-0000-0000-0000-000000000007', 'member@training.test.invalid', '{}', '{}'),
    ('18000000-0000-0000-0000-000000000008', 'other@training.test.invalid', '{}', '{}');

update public.profiles set display_name = 'Leader One' where id = '18000000-0000-0000-0000-000000000001';
update public.profiles set display_name = 'District Verifier' where id = '18000000-0000-0000-0000-000000000004';
update public.profiles set display_name = 'State Approver' where id = '18000000-0000-0000-0000-000000000005';

insert into public.organisations (id, name, code) values
    ('28000000-0000-0000-0000-000000000001', 'Fictional Organisation R', 'TRN-A'),
    ('28000000-0000-0000-0000-000000000002', 'Fictional Organisation Other', 'TRN-B');
insert into public.districts (id, organisation_id, name, code) values
    ('38000000-0000-0000-0000-000000000001', '28000000-0000-0000-0000-000000000001', 'District R1', 'R1');
insert into public.schools (id, organisation_id, district_id, name, code) values
    ('48000000-0000-0000-0000-000000000001', '28000000-0000-0000-0000-000000000001',
     '38000000-0000-0000-0000-000000000001', 'School R1-1', 'SR11');
insert into public.units (id, organisation_id, district_id, school_id, name, code, wing) values
    ('58000000-0000-0000-0000-000000000001', '28000000-0000-0000-0000-000000000001', '38000000-0000-0000-0000-000000000001',
     '48000000-0000-0000-0000-000000000001', 'Unit R One', 'RU1', 'scouts'),
    ('58000000-0000-0000-0000-000000000002', '28000000-0000-0000-0000-000000000001', '38000000-0000-0000-0000-000000000001',
     '48000000-0000-0000-0000-000000000001', 'Unit R Two', 'RU2', 'guides');

insert into public.members (id, organisation_id, district_id, school_id, unit_id, member_code,
                            full_name, gender, date_of_birth, consent_given_by, status, user_id) values
    ('68000000-0000-0000-0000-000000000001', '28000000-0000-0000-0000-000000000001', '38000000-0000-0000-0000-000000000001',
     '48000000-0000-0000-0000-000000000001', '58000000-0000-0000-0000-000000000001', 'R-A', 'Member RA', 'male', '2013-01-01',
     'guardian', 'active', '18000000-0000-0000-0000-000000000007'),
    ('68000000-0000-0000-0000-000000000002', '28000000-0000-0000-0000-000000000001', '38000000-0000-0000-0000-000000000001',
     '48000000-0000-0000-0000-000000000001', '58000000-0000-0000-0000-000000000001', 'R-B', 'Member RB (left)', 'male', '2013-01-01',
     'guardian', 'inactive', null),
    ('68000000-0000-0000-0000-000000000003', '28000000-0000-0000-0000-000000000001', '38000000-0000-0000-0000-000000000001',
     '48000000-0000-0000-0000-000000000001', '58000000-0000-0000-0000-000000000002', 'R-C', 'Member RC', 'female', '2013-01-01',
     'guardian', 'active', null);

create function pg_temp.assign(p_user uuid, p_role text, p_org uuid, p_district uuid, p_school uuid, p_unit uuid)
returns void language sql as $$
    insert into public.user_assignments (user_id, role_id, organisation_id, district_id, school_id, unit_id)
    select p_user, id, p_org, p_district, p_school, p_unit from public.roles where code = p_role;
$$;
select pg_temp.assign('18000000-0000-0000-0000-000000000001', 'scout_master', '28000000-0000-0000-0000-000000000001',
    '38000000-0000-0000-0000-000000000001', '48000000-0000-0000-0000-000000000001', '58000000-0000-0000-0000-000000000001');
select pg_temp.assign('18000000-0000-0000-0000-000000000002', 'guide_captain', '28000000-0000-0000-0000-000000000001',
    '38000000-0000-0000-0000-000000000001', '48000000-0000-0000-0000-000000000001', '58000000-0000-0000-0000-000000000002');
select pg_temp.assign('18000000-0000-0000-0000-000000000003', 'school_coordinator', '28000000-0000-0000-0000-000000000001',
    '38000000-0000-0000-0000-000000000001', '48000000-0000-0000-0000-000000000001', null);
select pg_temp.assign('18000000-0000-0000-0000-000000000004', 'district_official', '28000000-0000-0000-0000-000000000001',
    '38000000-0000-0000-0000-000000000001', null, null);
select pg_temp.assign('18000000-0000-0000-0000-000000000005', 'state_official', '28000000-0000-0000-0000-000000000001', null, null, null);
select pg_temp.assign('18000000-0000-0000-0000-000000000006', 'super_admin', '28000000-0000-0000-0000-000000000001', null, null, null);
select pg_temp.assign('18000000-0000-0000-0000-000000000007', 'member', '28000000-0000-0000-0000-000000000001',
    '38000000-0000-0000-0000-000000000001', '48000000-0000-0000-0000-000000000001', '58000000-0000-0000-0000-000000000001');
select pg_temp.assign('18000000-0000-0000-0000-000000000008', 'super_admin', '28000000-0000-0000-0000-000000000002', null, null, null);

create function pg_temp.act_as(p_user uuid) returns void language sql as $$
    select set_config('request.jwt.claim.sub', p_user::text, true),
           set_config('request.jwt.claims',
               json_build_object('sub', p_user, 'role', 'authenticated')::text, true);
$$;

create function pg_temp.level(p_code text) returns uuid language sql as $$
    select id from public.training_levels
    where organisation_id = '28000000-0000-0000-0000-000000000001' and code = p_code;
$$;
create function pg_temp.req(p_title text) returns uuid language sql as $$
    select id from public.training_requirements where title = p_title;
$$;
create function pg_temp.badge(p_code text) returns uuid language sql as $$
    select id from public.badges where organisation_id = '28000000-0000-0000-0000-000000000001' and code = p_code;
$$;
create function pg_temp.progress(p_member uuid, p_title text) returns uuid language sql as $$
    select id from public.member_requirement_progress where member_id = p_member and requirement_id = pg_temp.req(p_title);
$$;
create function pg_temp.today() returns date language sql as $$
    select (now() at time zone 'Asia/Kolkata')::date;
$$;

set local role authenticated;

-- ---------------------------------------------------------------------------
-- HSGA defaults and syllabus configuration
-- ---------------------------------------------------------------------------

select pg_temp.act_as('18000000-0000-0000-0000-000000000006');

select extensions.results_eq(
    $$select name, duration_months from public.training_levels
      where organisation_id = '28000000-0000-0000-0000-000000000001' order by sequence$$,
    $$values ('Praveshika'::text, 3), ('Komal Pad', 6), ('Dhruv Pad', 9), ('Gurupadh', 12), ('Rajya Puraskar', 6)$$,
    'every organisation gets HSGA''s five levels in order');
select extensions.is(
    (select count(*)::integer from public.badges where organisation_id = '28000000-0000-0000-0000-000000000001'),
    19,
    'and the proficiency badges named in the PRD');

select public.save_training_requirement(null, pg_temp.level('PRAVESHIKA'),
    '{"category": "knots_lashings", "title": "Demo knots", "sequence": 1}');
select public.save_training_requirement(null, pg_temp.level('PRAVESHIKA'),
    '{"category": "first_aid", "title": "Demo first aid", "requires_approval": true, "sequence": 2}');
select extensions.results_eq(
    $$select title, mandatory, requires_approval from public.training_requirements order by sequence$$,
    $$values ('Demo knots'::text, true, false), ('Demo first aid', true, true)$$,
    'the super admin adds requirements (mandatory by default)');
select extensions.throws_ok(
    $$select public.save_training_requirement(null, pg_temp.level('PRAVESHIKA'), '{"category": "first_aid"}')$$,
    '22023', null, 'a requirement needs a title');
select extensions.throws_ok(
    $$select public.save_training_requirement(pg_temp.req('Demo knots'), pg_temp.level('KOMAL_PAD'),
        '{"category": "knots_lashings", "title": "Demo knots"}')$$,
    '22023', null, 'a requirement cannot move to another level');
select extensions.ok(
    public.save_badge(pg_temp.badge('COOK'), null, '{"code": "COOK", "name": "Cook", "requires_approval": false}')
        = pg_temp.badge('COOK'),
    'the super admin edits a badge');

select pg_temp.act_as('18000000-0000-0000-0000-000000000001');
select extensions.throws_ok(
    $$select public.save_training_requirement(null, pg_temp.level('PRAVESHIKA'),
        '{"category": "other", "title": "Sneaky"}')$$,
    '42501', null, 'a scout master cannot change the syllabus');

select pg_temp.act_as('18000000-0000-0000-0000-000000000008');
select extensions.is(
    (select count(*)::integer from public.training_requirements),
    0,
    'another organisation''s users cannot read this syllabus');

-- ---------------------------------------------------------------------------
-- Recording progress
-- ---------------------------------------------------------------------------

select pg_temp.act_as('18000000-0000-0000-0000-000000000001');
select extensions.ok(
    public.record_training_progress('68000000-0000-0000-0000-000000000001', pg_temp.req('Demo knots'),
        '{"status": "in_training", "notes": "Practising"}') is not null,
    'the scout master records progress for a member of their unit');
select extensions.throws_ok(
    $$select public.record_training_progress('68000000-0000-0000-0000-000000000001', pg_temp.req('Demo knots'),
        '{"status": "submitted"}')$$,
    '22023', null, 'submitting needs the completion date');
select extensions.throws_ok(
    format($$select public.record_training_progress('68000000-0000-0000-0000-000000000001', pg_temp.req('Demo knots'),
        '{"status": "submitted", "completed_on": "%s"}')$$, pg_temp.today() + 1),
    '22023', null, 'the completion date cannot be in the future');
select extensions.throws_ok(
    $$select public.record_training_progress('68000000-0000-0000-0000-000000000001', pg_temp.req('Demo knots'),
        '{"status": "verified", "completed_on": "2026-12-01"}')$$,
    '22023', null, 'a leader cannot mark progress as verified');
select extensions.throws_ok(
    $$select public.record_training_progress('68000000-0000-0000-0000-000000000001', pg_temp.req('Demo knots'),
        '{"status": "submitted", "completed_on": "2026-12-01", "score": 120}')$$,
    '23514', null, 'the score is 0 to 100');
select public.record_training_progress('68000000-0000-0000-0000-000000000001', pg_temp.req('Demo knots'),
    '{"status": "submitted", "completed_on": "2026-12-01", "assessor_name": "Examiner E", "score": 85}');
select public.record_training_progress('68000000-0000-0000-0000-000000000001', pg_temp.req('Demo first aid'),
    '{"status": "submitted", "completed_on": "2026-12-02"}');
select extensions.results_eq(
    $$select status, submitted_by_name, score from public.member_requirement_progress order by completed_on$$,
    $$values ('submitted'::text, 'Leader One'::text, 85.00::numeric), ('submitted', 'Leader One', null)$$,
    'submitted progress keeps who submitted it');
select extensions.throws_ok(
    $$select public.record_training_progress('68000000-0000-0000-0000-000000000002', pg_temp.req('Demo knots'),
        '{"status": "in_training"}')$$,
    '22023', null, 'progress is not recorded for inactive members');
select extensions.throws_ok(
    $$select public.record_training_progress('68000000-0000-0000-0000-000000000003', pg_temp.req('Demo knots'),
        '{"status": "in_training"}')$$,
    '42501', null, 'a scout master cannot record for another unit');

select pg_temp.act_as('18000000-0000-0000-0000-000000000005');
select extensions.throws_ok(
    $$select public.record_training_progress('68000000-0000-0000-0000-000000000001', pg_temp.req('Demo knots'),
        '{"status": "in_training"}')$$,
    '42501', null, 'a state official does not record progress');
select extensions.throws_ok(
    $$insert into public.member_requirement_progress (member_id, requirement_id, status)
      values ('68000000-0000-0000-0000-000000000003', pg_temp.req('Demo knots'), 'approved')$$,
    '42501', null, 'progress cannot be written directly');

-- Who can see it
select pg_temp.act_as('18000000-0000-0000-0000-000000000002');
select extensions.is((select count(*)::integer from public.member_requirement_progress), 0,
    'a leader of another unit cannot see the progress');
select pg_temp.act_as('18000000-0000-0000-0000-000000000007');
select extensions.is((select count(*)::integer from public.member_requirement_progress), 2,
    'the member sees their own progress');
select pg_temp.act_as('18000000-0000-0000-0000-000000000003');
select extensions.is((select count(*)::integer from public.member_requirement_progress), 2,
    'the school coordinator sees it');

-- ---------------------------------------------------------------------------
-- Verification and approval
-- ---------------------------------------------------------------------------

select extensions.throws_ok(
    $$select public.decide_training_progress(pg_temp.progress('68000000-0000-0000-0000-000000000001', 'Demo knots'), 'verified')$$,
    '42501', null, 'a school coordinator cannot verify');

select pg_temp.act_as('18000000-0000-0000-0000-000000000004');
select extensions.results_eq(
    $$select kind, step, item_name, submitted_by_name from public.training_queue() order by item_name$$,
    $$values ('requirement'::text, 'verify'::text, 'Demo first aid'::text, 'Leader One'::text),
             ('requirement', 'verify', 'Demo knots', 'Leader One')$$,
    'the district official''s queue lists what is waiting for verification');
select extensions.throws_ok(
    $$select public.decide_training_progress(pg_temp.progress('68000000-0000-0000-0000-000000000001', 'Demo knots'), 'rework', 'no')$$,
    '22023', null, 'rework needs a reason');
select extensions.throws_ok(
    $$select public.decide_training_progress(pg_temp.progress('68000000-0000-0000-0000-000000000001', 'Demo knots'), 'approved')$$,
    '22023', null, 'submitted progress is verified before it is approved');
select extensions.is(
    public.decide_training_progress(pg_temp.progress('68000000-0000-0000-0000-000000000001', 'Demo knots'),
        'rework', 'Show the reef knot again'),
    'rework',
    'the verifier sends it back with a reason');

select pg_temp.act_as('18000000-0000-0000-0000-000000000001');
select public.record_training_progress('68000000-0000-0000-0000-000000000001', pg_temp.req('Demo knots'),
    '{"status": "submitted", "completed_on": "2026-12-05"}');

select pg_temp.act_as('18000000-0000-0000-0000-000000000004');
select extensions.is(
    public.decide_training_progress(pg_temp.progress('68000000-0000-0000-0000-000000000001', 'Demo knots'), 'verified'),
    'verified',
    'the resubmission is verified, which completes a requirement that needs no approval');
select extensions.is(
    public.decide_training_progress(pg_temp.progress('68000000-0000-0000-0000-000000000001', 'Demo first aid'), 'verified'),
    'verified',
    'the district verifies the requirement that needs approval');
select extensions.throws_ok(
    $$select public.decide_training_progress(pg_temp.progress('68000000-0000-0000-0000-000000000001', 'Demo knots'), 'approved')$$,
    '22023', null, 'nothing more is needed for a requirement without approval');

select pg_temp.act_as('18000000-0000-0000-0000-000000000001');
select extensions.throws_ok(
    $$select public.record_training_progress('68000000-0000-0000-0000-000000000001', pg_temp.req('Demo knots'),
        '{"status": "in_training"}')$$,
    '22023', null, 'verified progress cannot be changed by the leader');

select pg_temp.act_as('18000000-0000-0000-0000-000000000005');
select extensions.results_eq(
    $$select step, item_name, verified_by_name from public.training_queue()$$,
    $$values ('approve'::text, 'Demo first aid'::text, 'District Verifier'::text)$$,
    'the state official''s queue lists what is waiting for approval');
select extensions.is(
    public.decide_training_progress(pg_temp.progress('68000000-0000-0000-0000-000000000001', 'Demo first aid'), 'approved'),
    'approved',
    'the state official approves it');

-- Separation of duties: the super admin can do everything, but not twice on the same item.
select pg_temp.act_as('18000000-0000-0000-0000-000000000006');
select public.record_training_progress('68000000-0000-0000-0000-000000000003', pg_temp.req('Demo first aid'),
    '{"status": "submitted", "completed_on": "2026-12-03"}');
select extensions.throws_ok(
    $$select public.decide_training_progress(pg_temp.progress('68000000-0000-0000-0000-000000000003', 'Demo first aid'), 'verified')$$,
    '42501', null, 'nobody verifies their own submission');
select pg_temp.act_as('18000000-0000-0000-0000-000000000004');
select public.decide_training_progress(pg_temp.progress('68000000-0000-0000-0000-000000000003', 'Demo first aid'), 'verified');
select pg_temp.act_as('18000000-0000-0000-0000-000000000006');
select extensions.throws_ok(
    $$select public.decide_training_progress(pg_temp.progress('68000000-0000-0000-0000-000000000003', 'Demo first aid'), 'approved')$$,
    '42501', null, 'nobody approves what they submitted');

-- ---------------------------------------------------------------------------
-- Badges
-- ---------------------------------------------------------------------------

select pg_temp.act_as('18000000-0000-0000-0000-000000000001');
select public.record_badge_assessment('68000000-0000-0000-0000-000000000001', pg_temp.badge('SWIMMER'),
    '{"assessed_on": "2026-12-01", "examiner_name": "Examiner S", "result": "fail"}');
select public.record_badge_assessment('68000000-0000-0000-0000-000000000001', pg_temp.badge('COOK'),
    '{"assessed_on": "2026-12-01", "examiner_name": "Examiner C", "result": "pass", "evidence_note": "Cooked a camp meal"}');
select public.record_badge_assessment('68000000-0000-0000-0000-000000000001', pg_temp.badge('CYCLIST'),
    '{"assessed_on": "2026-12-01", "examiner_name": "Examiner Y", "result": "pass"}');
select extensions.results_eq(
    $$select g.code, b.status from public.member_badges b join public.badges g on g.id = b.badge_id order by g.code$$,
    $$values ('COOK'::text, 'submitted'::text), ('CYCLIST', 'submitted'), ('SWIMMER', 'not_passed')$$,
    'a pass is submitted for verification; a fail is kept as not passed');
select extensions.throws_ok(
    $$select public.record_badge_assessment('68000000-0000-0000-0000-000000000001', pg_temp.badge('COOK'),
        '{"assessed_on": "2026-12-01", "result": "pass"}')$$,
    '22023', null, 'the examiner''s name is required');

select pg_temp.act_as('18000000-0000-0000-0000-000000000004');
select extensions.is(
    (select count(*)::integer from public.training_queue() where kind = 'badge'),
    2,
    'passed badges wait for verification; failed ones do not');
select extensions.is(
    public.decide_badge((select b.id from public.member_badges b where b.badge_id = pg_temp.badge('COOK')), 'issued'),
    'issued',
    'verifying a badge that needs no approval issues it');
select extensions.throws_ok(
    $$select public.decide_badge((select b.id from public.member_badges b where b.badge_id = pg_temp.badge('CYCLIST')), 'issued')$$,
    '22023', null, 'a badge that needs approval is verified first');
select extensions.is(
    public.decide_badge((select b.id from public.member_badges b where b.badge_id = pg_temp.badge('CYCLIST')), 'verified'),
    'verified',
    'the district verifies it');

select pg_temp.act_as('18000000-0000-0000-0000-000000000005');
select extensions.is(
    public.decide_badge((select b.id from public.member_badges b where b.badge_id = pg_temp.badge('CYCLIST')), 'issued'),
    'issued',
    'the state official approves and issues it');
select extensions.ok(
    (select bool_and(badge_number ~ '^HSGA-TG-B-[0-9]{6}$' and issued_on = pg_temp.today())
     from public.member_badges where status = 'issued'),
    'issued badges get a badge number and issue date');

select pg_temp.act_as('18000000-0000-0000-0000-000000000001');
select extensions.throws_ok(
    $$select public.record_badge_assessment('68000000-0000-0000-0000-000000000001', pg_temp.badge('CYCLIST'),
        '{"assessed_on": "2026-12-01", "examiner_name": "Someone", "result": "fail"}')$$,
    '22023', null, 'an issued badge cannot be re-assessed by the leader');

-- ---------------------------------------------------------------------------
-- Audit trail
-- ---------------------------------------------------------------------------

reset role;
select extensions.results_eq(
    $$select action, count(*)::integer from public.audit_events
      where organisation_id = '28000000-0000-0000-0000-000000000001'
        and (action like 'training%' or action like 'badge%')
      group by action order by action collate "C"$$,
    $$values ('badge.assessed'::text, 3), ('badge.issued', 2), ('badge.updated', 1), ('badge.verified', 1),
             ('training.approved', 1), ('training.progress_recorded', 5), ('training.rework', 1),
             ('training.verified', 3), ('training_requirement.created', 2)$$,
    'every change is audited');

select * from extensions.finish();
rollback;
