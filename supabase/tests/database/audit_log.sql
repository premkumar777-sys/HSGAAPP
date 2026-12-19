begin;

create extension if not exists pgtap with schema extensions;

select extensions.plan(24);

-- Synthetic fixtures only.
insert into auth.users (id, email, raw_app_meta_data, raw_user_meta_data) values
    ('1a000000-0000-0000-0000-000000000001', 'admin-a@audit.test.invalid', '{}', '{}'),
    ('1a000000-0000-0000-0000-000000000002', 'state-a@audit.test.invalid', '{}', '{}'),
    ('1a000000-0000-0000-0000-000000000003', 'district-a@audit.test.invalid', '{}', '{}'),
    ('1a000000-0000-0000-0000-000000000004', 'admin-b@audit.test.invalid', '{}', '{}');

update public.profiles set display_name = 'Audit Admin A' where id = '1a000000-0000-0000-0000-000000000001';
update public.profiles set display_name = 'Audit District A' where id = '1a000000-0000-0000-0000-000000000003';

insert into public.organisations (id, name, code) values
    ('2a000000-0000-0000-0000-000000000001', 'Fictional Organisation Audit A', 'AUD-A'),
    ('2a000000-0000-0000-0000-000000000002', 'Fictional Organisation Audit B', 'AUD-B');
insert into public.districts (id, organisation_id, name, code) values
    ('3a000000-0000-0000-0000-000000000001', '2a000000-0000-0000-0000-000000000001', 'District AA', 'AA');
insert into public.schools (id, organisation_id, district_id, name, code) values
    ('4a000000-0000-0000-0000-000000000001', '2a000000-0000-0000-0000-000000000001',
     '3a000000-0000-0000-0000-000000000001', 'School AA-1', 'SAA1');
insert into public.units (id, organisation_id, district_id, school_id, name, code, wing) values
    ('5a000000-0000-0000-0000-000000000001', '2a000000-0000-0000-0000-000000000001', '3a000000-0000-0000-0000-000000000001',
     '4a000000-0000-0000-0000-000000000001', 'Unit AA One', 'AU1', 'scouts');
insert into public.members (id, organisation_id, district_id, school_id, unit_id, member_code,
                            full_name, gender, date_of_birth, consent_given_by, status) values
    ('6a000000-0000-0000-0000-000000000001', '2a000000-0000-0000-0000-000000000001', '3a000000-0000-0000-0000-000000000001',
     '4a000000-0000-0000-0000-000000000001', '5a000000-0000-0000-0000-000000000001', 'AUD-M1', 'Member Audit One',
     'male', '2013-01-01', 'guardian', 'active');

insert into public.user_assignments (user_id, role_id, organisation_id, district_id)
select u.id, r.id, u.org, u.district
from (values
    ('1a000000-0000-0000-0000-000000000001'::uuid, 'super_admin', '2a000000-0000-0000-0000-000000000001'::uuid, null::uuid),
    ('1a000000-0000-0000-0000-000000000002'::uuid, 'state_official', '2a000000-0000-0000-0000-000000000001'::uuid, null::uuid),
    ('1a000000-0000-0000-0000-000000000003'::uuid, 'district_official', '2a000000-0000-0000-0000-000000000001'::uuid,
     '3a000000-0000-0000-0000-000000000001'::uuid),
    ('1a000000-0000-0000-0000-000000000004'::uuid, 'super_admin', '2a000000-0000-0000-0000-000000000002'::uuid, null::uuid)
) as u (id, role, org, district)
join public.roles as r on r.code = u.role;

-- Events written directly (as the database owner) so times are known.
delete from public.audit_events
where organisation_id in ('2a000000-0000-0000-0000-000000000001', '2a000000-0000-0000-0000-000000000002');
insert into public.audit_events (id, actor_user_id, organisation_id, action, entity_type, entity_id, occurred_at, details) values
    -- 19 Dec 2026, 01:30 IST (still 18 Dec in UTC)
    ('7a000000-0000-0000-0000-000000000001', '1a000000-0000-0000-0000-000000000003', '2a000000-0000-0000-0000-000000000001',
     'member.updated', 'member', '6a000000-0000-0000-0000-000000000001', '2026-12-18 20:00:00+00',
     '{"old": {"full_name": "Member Audit 1"}, "new": {"full_name": "Member Audit One"}}'),
    ('7a000000-0000-0000-0000-000000000002', '1a000000-0000-0000-0000-000000000001', '2a000000-0000-0000-0000-000000000001',
     'certificate.revoked', 'certificate', null, '2026-12-19 06:00:00+00', '{"reason": "Test"}'),
    ('7a000000-0000-0000-0000-000000000003', null, '2a000000-0000-0000-0000-000000000001',
     'school.created', 'school', '4a000000-0000-0000-0000-000000000001', '2026-12-17 06:00:00+00', '{}'),
    ('7a000000-0000-0000-0000-000000000004', '1a000000-0000-0000-0000-000000000003', '2a000000-0000-0000-0000-000000000001',
     'member_contacts.viewed', 'member', '6a000000-0000-0000-0000-000000000001', '2026-12-19 07:00:00+00', '{}'),
    ('7a000000-0000-0000-0000-000000000005', '1a000000-0000-0000-0000-000000000004', '2a000000-0000-0000-0000-000000000002',
     'school.created', 'school', null, '2026-12-19 08:00:00+00', '{}');

create function pg_temp.act_as(p_user uuid) returns void language sql as $$
    select set_config('request.jwt.claim.sub', p_user::text, true),
           set_config('request.jwt.claims', json_build_object('sub', p_user, 'role', 'authenticated')::text, true);
$$;

-- Access -------------------------------------------------------------------

set local role anon;
select extensions.throws_ok($$select * from public.search_audit_events()$$,
    '42501', null, 'anonymous visitors cannot read the audit log');
reset role;

set local role authenticated;

select pg_temp.act_as('1a000000-0000-0000-0000-000000000002');
select extensions.throws_ok($$select * from public.search_audit_events()$$,
    '42501', 'not allowed to read the audit log', 'a state official cannot read the audit log (no audit.read)');

select pg_temp.act_as('1a000000-0000-0000-0000-000000000003');
select extensions.throws_ok($$select * from public.search_audit_events()$$,
    '42501', 'not allowed to read the audit log', 'a district official cannot read the audit log');
select extensions.throws_ok($$select * from public.audit_filter_options()$$,
    '42501', 'not allowed to read the audit log', 'nor list its filter options');
select extensions.throws_ok($$select * from public.export_audit_events()$$,
    '42501', 'not allowed to read the audit log', 'nor export it');

select pg_temp.act_as('1a000000-0000-0000-0000-000000000001');
select extensions.throws_ok($$select count(*) from public.audit_events$$,
    '42501', null, 'even the Super Admin cannot read the table directly');
select extensions.throws_ok(
    $$update public.audit_events set action = 'x' where id = '7a000000-0000-0000-0000-000000000001'$$,
    '42501', null, 'audit events cannot be changed');
select extensions.throws_ok(
    $$delete from public.audit_events where id = '7a000000-0000-0000-0000-000000000001'$$,
    '42501', null, 'audit events cannot be deleted');

-- Search -------------------------------------------------------------------

select extensions.results_eq(
    $$select id from public.search_audit_events()$$,
    $$values ('7a000000-0000-0000-0000-000000000004'::uuid), ('7a000000-0000-0000-0000-000000000002'::uuid),
             ('7a000000-0000-0000-0000-000000000001'::uuid), ('7a000000-0000-0000-0000-000000000003'::uuid)$$,
    'the Super Admin sees their organisation''s events, newest first, and none of another organisation');

select extensions.is(
    (select array_agg(id order by occurred_at) from public.search_audit_events(p_from => '2026-12-19', p_to => '2026-12-19')),
    array['7a000000-0000-0000-0000-000000000001', '7a000000-0000-0000-0000-000000000002',
          '7a000000-0000-0000-0000-000000000004']::uuid[],
    'dates are Indian Standard Time days (01:30 IST on 19 Dec counts as 19 Dec)');
select extensions.is(
    (select count(*)::integer from public.search_audit_events(p_to => '2026-12-18')),
    1, 'the end date is inclusive and excludes the next IST day');

select extensions.is(
    (select count(*)::integer from public.search_audit_events(p_actor_user_id => '1a000000-0000-0000-0000-000000000003')),
    2, 'filters by who acted');
select extensions.is(
    (select array_agg(action) from public.search_audit_events(p_module => 'member')),
    array['member.updated'], 'filters by module (member, not member_contacts)');
select extensions.is(
    (select count(*)::integer from public.search_audit_events(p_entity_id => '6a000000-0000-0000-0000-000000000001')),
    2, 'filters by record');

select extensions.is(
    (select array_agg(id) from public.search_audit_events(
        p_before_at => '2026-12-19 06:00:00+00', p_before_id => '7a000000-0000-0000-0000-000000000002', p_limit => 1)),
    array['7a000000-0000-0000-0000-000000000001']::uuid[],
    'pages continue after the last event shown');
select extensions.throws_ok(
    $$select * from public.search_audit_events(p_before_at => now())$$,
    '22023', null, 'paging needs both time and id');
select extensions.throws_ok(
    $$select * from public.search_audit_events(p_from => '2026-12-20', p_to => '2026-12-19')$$,
    '22023', 'The start date must be on or before the end date.', 'dates must be in order');

select extensions.is(
    (select actor_name || ' | ' || actor_roles || ' | ' || entity_label
     from public.search_audit_events() where id = '7a000000-0000-0000-0000-000000000001'),
    'Audit District A | District Official | Member Audit One (AUD-M1)',
    'events show who acted, their role and a readable record name');
select extensions.is(
    (select actor_name || ' | ' || entity_label
     from public.search_audit_events() where id = '7a000000-0000-0000-0000-000000000003'),
    'System | School AA-1', 'events with no user show as System');
select extensions.is(
    (select details -> 'new' ->> 'full_name' from public.search_audit_events()
     where id = '7a000000-0000-0000-0000-000000000001'),
    'Member Audit One', 'old and new values are returned');

select extensions.ok(
    (select (o -> 'modules') @> '["member", "certificate", "school", "member_contacts"]'
        and (o -> 'actors') @> '[{"name": "Audit District A"}]'
        and jsonb_array_length(o -> 'actors') = 2
     from public.audit_filter_options() as o),
    'filter options list the modules and the people who acted');

-- Export -------------------------------------------------------------------

select extensions.is(
    (select count(*)::integer from public.export_audit_events(p_module => 'member')),
    1, 'export returns the filtered events');
select extensions.is(
    (select details from public.search_audit_events(p_module => 'audit')),
    '{"rows": 1, "filters": {"module": "member"}}'::jsonb,
    'each export is itself recorded, with the filters and the number of rows');

select pg_temp.act_as('1a000000-0000-0000-0000-000000000004');
select extensions.is(
    (select array_agg(id) from public.search_audit_events()),
    array['7a000000-0000-0000-0000-000000000005']::uuid[],
    'another organisation''s Super Admin sees only their own events');

reset role;

select * from extensions.finish();
rollback;
