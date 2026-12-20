begin;

create extension if not exists pgtap with schema extensions;

select extensions.plan(30);

-- Synthetic fixtures only.
insert into auth.users (id, email, raw_app_meta_data, raw_user_meta_data) values
    ('1e000000-0000-0000-0000-000000000001', 'district-one@evdocs.test.invalid', '{}', '{}'),
    ('1e000000-0000-0000-0000-000000000002', 'head@evdocs.test.invalid', '{}', '{}'),
    ('1e000000-0000-0000-0000-000000000003', 'other-leader@evdocs.test.invalid', '{}', '{}'),
    ('1e000000-0000-0000-0000-000000000004', 'state@evdocs.test.invalid', '{}', '{}'),
    ('1e000000-0000-0000-0000-000000000005', 'district-two@evdocs.test.invalid', '{}', '{}'),
    ('1e000000-0000-0000-0000-000000000006', 'secretary@evdocs.test.invalid', '{}', '{}');

insert into public.organisations (id, name, code) values
    ('2e000000-0000-0000-0000-000000000001', 'Fictional Organisation Event Docs', 'EVD');
insert into public.districts (id, organisation_id, name, code) values
    ('3e000000-0000-0000-0000-000000000001', '2e000000-0000-0000-0000-000000000001', 'District EvDocs One', 'ED1'),
    ('3e000000-0000-0000-0000-000000000002', '2e000000-0000-0000-0000-000000000001', 'District EvDocs Two', 'ED2');
insert into public.schools (id, organisation_id, district_id, name, code) values
    ('4e000000-0000-0000-0000-000000000001', '2e000000-0000-0000-0000-000000000001',
     '3e000000-0000-0000-0000-000000000001', 'School EvDocs One', 'ES1');
insert into public.units (id, organisation_id, district_id, school_id, name, code, wing) values
    ('5e000000-0000-0000-0000-000000000001', '2e000000-0000-0000-0000-000000000001', '3e000000-0000-0000-0000-000000000001',
     '4e000000-0000-0000-0000-000000000001', 'Unit EvDocs One', 'EU1', 'scouts'),
    ('5e000000-0000-0000-0000-000000000002', '2e000000-0000-0000-0000-000000000001', '3e000000-0000-0000-0000-000000000001',
     '4e000000-0000-0000-0000-000000000001', 'Unit EvDocs Two', 'EU2', 'scouts');
insert into public.members (id, organisation_id, district_id, school_id, unit_id, member_code,
                            full_name, gender, date_of_birth, consent_given_by, status) values
    ('6e000000-0000-0000-0000-000000000001', '2e000000-0000-0000-0000-000000000001', '3e000000-0000-0000-0000-000000000001',
     '4e000000-0000-0000-0000-000000000001', '5e000000-0000-0000-0000-000000000001', 'EVD-M1', 'Member EvDocs One',
     'male', '2013-01-01', 'guardian', 'active');

insert into public.user_assignments (user_id, role_id, organisation_id, district_id, school_id, unit_id)
select u.id, r.id, '2e000000-0000-0000-0000-000000000001', u.district, u.school, u.unit
from (values
    ('1e000000-0000-0000-0000-000000000001'::uuid, 'district_official', '3e000000-0000-0000-0000-000000000001'::uuid,
     null::uuid, null::uuid),
    ('1e000000-0000-0000-0000-000000000002'::uuid, 'scout_master', '3e000000-0000-0000-0000-000000000001'::uuid,
     '4e000000-0000-0000-0000-000000000001'::uuid, '5e000000-0000-0000-0000-000000000001'::uuid),
    ('1e000000-0000-0000-0000-000000000003'::uuid, 'scout_master', '3e000000-0000-0000-0000-000000000001'::uuid,
     '4e000000-0000-0000-0000-000000000001'::uuid, '5e000000-0000-0000-0000-000000000002'::uuid),
    ('1e000000-0000-0000-0000-000000000004'::uuid, 'state_official', null, null, null),
    ('1e000000-0000-0000-0000-000000000005'::uuid, 'district_official', '3e000000-0000-0000-0000-000000000002'::uuid,
     null, null),
    ('1e000000-0000-0000-0000-000000000006'::uuid, 'secretary', null, null, null)
) as u (id, role, district, school, unit)
join public.roles as r on r.code = u.role;

-- An approved district camp headed by scout master 2, a draft one, and a cancelled one.
insert into public.events (id, organisation_id, event_code, title, kind, level, district_id, status, venue,
                           starts_on, ends_on, head_user_id, created_by) values
    ('7e000000-0000-0000-0000-000000000001', '2e000000-0000-0000-0000-000000000001', 'EVT-TEST-0001',
     'Fictional Winter Camp', 'camp', 'district', '3e000000-0000-0000-0000-000000000001', 'approved',
     'Fictional Campsite', private.today_ist() - 1, private.today_ist() + 1,
     '1e000000-0000-0000-0000-000000000002', '1e000000-0000-0000-0000-000000000001'),
    ('7e000000-0000-0000-0000-000000000002', '2e000000-0000-0000-0000-000000000001', 'EVT-TEST-0002',
     'Fictional Draft Rally', 'rally', 'district', '3e000000-0000-0000-0000-000000000001', 'draft',
     'Fictional Ground', private.today_ist() + 10, private.today_ist() + 10,
     '1e000000-0000-0000-0000-000000000002', '1e000000-0000-0000-0000-000000000001'),
    ('7e000000-0000-0000-0000-000000000003', '2e000000-0000-0000-0000-000000000001', 'EVT-TEST-0003',
     'Fictional Hike', 'hike', 'district', '3e000000-0000-0000-0000-000000000001', 'cancelled',
     'Fictional Hill', private.today_ist() - 5, private.today_ist() - 5,
     '1e000000-0000-0000-0000-000000000002', '1e000000-0000-0000-0000-000000000001');

create function pg_temp.act_as(p_user uuid) returns void language sql as $$
    select set_config('request.jwt.claim.sub', p_user::text, true),
           set_config('request.jwt.claims', json_build_object('sub', p_user, 'role', 'authenticated')::text, true);
$$;
-- Stands in for the file arriving in Storage (the Edge Function's signed upload).
create function pg_temp.put_file(p_version uuid, p_size bigint, p_mime text) returns void language sql as $$
    insert into storage.objects (bucket_id, name, metadata)
    select 'documents', storage_path, jsonb_build_object('size', p_size, 'mimetype', p_mime)
    from public.document_versions where id = p_version;
$$;
create table pg_temp.ids (name text primary key, document_id uuid, version_id uuid);
grant all on pg_temp.ids to authenticated;

-- Upload ------------------------------------------------------------------------

set local role authenticated;
select pg_temp.act_as('1e000000-0000-0000-0000-000000000002');

insert into pg_temp.ids
select 'photo', document_id, version_id
from public.begin_document_upload(null, 'event', '7e000000-0000-0000-0000-000000000001', 'event_photo',
                                  'Flag ceremony', null, null, false, 'flag.jpg', 'image/jpeg', 2048);
reset role;
select pg_temp.put_file((select version_id from pg_temp.ids where name = 'photo'), 2048, 'image/jpeg');
set local role authenticated;
select extensions.lives_ok(
    $$select public.finish_document_upload((select version_id from pg_temp.ids where name = 'photo'))$$,
    'the camp head adds a photo to the camp');

insert into pg_temp.ids
select 'restricted', document_id, version_id
from public.begin_document_upload(null, 'event', '7e000000-0000-0000-0000-000000000001', 'event_other',
                                  'Medical log', null, null, true, 'medical.pdf', 'application/pdf', 4096);
reset role;
select pg_temp.put_file((select version_id from pg_temp.ids where name = 'restricted'), 4096, 'application/pdf');
set local role authenticated;
select extensions.lives_ok(
    $$select public.finish_document_upload((select version_id from pg_temp.ids where name = 'restricted'))$$,
    'the camp head adds a restricted document');

select extensions.throws_ok(
    $$select * from public.begin_document_upload(null, 'event', '7e000000-0000-0000-0000-000000000001',
        'event_permission', 'Letter', null, current_date + 30, false, 'letter.pdf', 'application/pdf', 100)$$,
    '22023', 'Camp and event documents have no expiry date.',
    'event documents take no expiry date');

select extensions.throws_ok(
    $$select * from public.begin_document_upload(null, 'event', '7e000000-0000-0000-0000-000000000001',
        'member_other', 'Wrong type', null, null, false, 'x.pdf', 'application/pdf', 100)$$,
    '22023', 'Choose a document type for this record.',
    'a member document type cannot go on an event');

select extensions.is(
    (select (public.event_detail('7e000000-0000-0000-0000-000000000001') -> 'can') -> 'add_documents'),
    'true'::jsonb, 'event_detail: the head may add documents');

-- Another scout master in the district: sees, cannot add or archive ------------

select pg_temp.act_as('1e000000-0000-0000-0000-000000000003');

select extensions.is(
    (select count(*)::integer from public.list_documents('event', '7e000000-0000-0000-0000-000000000001')),
    2, 'a leader who can see the camp sees its documents');
select extensions.is(
    (select title from public.list_documents('event', '7e000000-0000-0000-0000-000000000001')
     where type_code = 'event_photo'),
    'Flag ceremony', 'the photo shows with its title');
select extensions.is(
    (select array[title, coalesce(can_open, false)::text]
     from public.list_documents('event', '7e000000-0000-0000-0000-000000000001') where sensitive),
    array[null, 'false'], 'a restricted event document is listed without its title and cannot be opened');
select extensions.is(
    (select bool_or(can_manage) from public.list_documents('event', '7e000000-0000-0000-0000-000000000001')),
    false, 'and cannot be managed by a leader who does not run the camp');
select extensions.is(
    (select owner_detail from public.list_documents('event', '7e000000-0000-0000-0000-000000000001')
     where type_code = 'event_photo'),
    'EVT-TEST-0001 · ' || to_char((now() at time zone 'Asia/Kolkata')::date - 1, 'FMDD Mon YYYY'), 'the owner detail is the event code and date');
select extensions.is(
    (select count(*)::integer from public.list_documents(null, null) where owner_type = 'event'),
    2, 'event documents appear in the all-documents list');
select extensions.is(
    (select (public.event_detail('7e000000-0000-0000-0000-000000000001') -> 'can')
            - array['edit', 'submit', 'decide', 'cancel', 'manage_staff', 'edit_programme', 'take_roll', 'report',
                    'register', 'see_participants']),
    '{"see_documents": true, "add_documents": false}'::jsonb, 'event_detail: may see, may not add');

select extensions.throws_ok(
    $$select * from public.begin_document_upload(null, 'event', '7e000000-0000-0000-0000-000000000001',
        'event_photo', 'Mine', null, null, false, 'mine.jpg', 'image/jpeg', 100)$$,
    '42501', 'You are not allowed to add documents here.',
    'a leader who does not run the camp cannot add documents');
select extensions.throws_ok(
    $$select public.archive_document((select document_id from pg_temp.ids where name = 'photo'), 'Not mine')$$,
    '42501', 'You are not allowed to archive this document.',
    'nor archive them');

select extensions.ok(
    (select storage_path is not null
     from public.authorise_document_download((select document_id from pg_temp.ids where name = 'photo'))),
    'the photo can be downloaded');
select extensions.throws_ok(
    $$select * from public.authorise_document_download((select document_id from pg_temp.ids where name = 'restricted'))$$,
    '42501', 'You are not allowed to open this document.',
    'the restricted one cannot');

select extensions.throws_ok(
    $$select * from public.list_documents('event', '7e000000-0000-0000-0000-000000000002')$$,
    '42501', 'You are not allowed to see these documents.',
    'a draft event''s documents are hidden from those who cannot see the draft');

-- Others ------------------------------------------------------------------------

select pg_temp.act_as('1e000000-0000-0000-0000-000000000001');
select extensions.ok(
    (select can_open from public.list_documents('event', '7e000000-0000-0000-0000-000000000001') where sensitive),
    'the district official over the camp opens the restricted document');

select pg_temp.act_as('1e000000-0000-0000-0000-000000000004');
select extensions.is(
    (select count(*)::integer from public.list_documents('event', '7e000000-0000-0000-0000-000000000001')),
    2, 'a state official sees the camp''s documents');
select extensions.throws_ok(
    $$select * from public.begin_document_upload(null, 'event', '7e000000-0000-0000-0000-000000000001',
        'event_photo', 'State', null, null, false, 'state.jpg', 'image/jpeg', 100)$$,
    '42501', 'You are not allowed to add documents here.',
    'but cannot add any without documents.manage');

select pg_temp.act_as('1e000000-0000-0000-0000-000000000005');
select extensions.throws_ok(
    $$select * from public.list_documents('event', '7e000000-0000-0000-0000-000000000001')$$,
    '42501', 'You are not allowed to see these documents.',
    'another district cannot see the camp''s documents');

select pg_temp.act_as('1e000000-0000-0000-0000-000000000006');
select extensions.throws_ok(
    $$select * from public.list_documents('event', '7e000000-0000-0000-0000-000000000001')$$,
    '42501', 'You are not allowed to see these documents.',
    'seeing the event without documents.read is not enough');

-- Head archives; audit -------------------------------------------------------------

select pg_temp.act_as('1e000000-0000-0000-0000-000000000002');
select extensions.lives_ok(
    $$select public.archive_document((select document_id from pg_temp.ids where name = 'photo'), 'Blurred photo')$$,
    'the head archives a photo');

reset role;
select extensions.is(
    (select array_agg(action order by action) from public.audit_events
     where entity_type = 'document' and entity_id = (select document_id from pg_temp.ids where name = 'photo')),
    array['document.archived', 'document.downloaded', 'document.uploaded'],
    'upload, download and archive are audited');
select extensions.is(
    private.audit_entity_label('document', (select document_id from pg_temp.ids where name = 'photo'), null),
    'Photo: Fictional Winter Camp (EVT-TEST-0001)', 'the audit log names the event');
select extensions.throws_ok(
    $$update public.documents set expiry_date = current_date
      where id = (select document_id from pg_temp.ids where name = 'restricted')$$,
    '23514', null, 'the table itself refuses an expiry date on an event document');

-- Member history ----------------------------------------------------------------------

insert into public.event_registrations (event_id, member_id, unit_id) values
    ('7e000000-0000-0000-0000-000000000001', '6e000000-0000-0000-0000-000000000001', '5e000000-0000-0000-0000-000000000001'),
    ('7e000000-0000-0000-0000-000000000003', '6e000000-0000-0000-0000-000000000001', '5e000000-0000-0000-0000-000000000001');
insert into public.event_roll_calls (id, event_id, roll_date, geofence_result) values
    ('8e000000-0000-0000-0000-000000000001', '7e000000-0000-0000-0000-000000000001', private.today_ist() - 1, 'inside'),
    ('8e000000-0000-0000-0000-000000000002', '7e000000-0000-0000-0000-000000000001', private.today_ist(), 'inside');
insert into public.event_attendance (event_id, member_id, attendance_date, status, roll_call_id) values
    ('7e000000-0000-0000-0000-000000000001', '6e000000-0000-0000-0000-000000000001', private.today_ist() - 1,
     'present', '8e000000-0000-0000-0000-000000000001'),
    ('7e000000-0000-0000-0000-000000000001', '6e000000-0000-0000-0000-000000000001', private.today_ist(),
     'absent', '8e000000-0000-0000-0000-000000000002');

set local role authenticated;
select pg_temp.act_as('1e000000-0000-0000-0000-000000000002');
select extensions.is(
    (select detail from public.member_history('6e000000-0000-0000-0000-000000000001')
     where kind = 'event' and title = 'Camp: Fictional Winter Camp'),
    'EVT-TEST-0001 · 1 of 2 days present', 'the member''s history lists the camp with days present');
select extensions.is(
    (select detail from public.member_history('6e000000-0000-0000-0000-000000000001')
     where kind = 'event' and title = 'Hike: Fictional Hike'),
    'EVT-TEST-0003 · Cancelled', 'a cancelled event shows as cancelled');

reset role;
update public.event_registrations set status = 'withdrawn'
where event_id = '7e000000-0000-0000-0000-000000000003';
set local role authenticated;
select extensions.is(
    (select count(*)::integer from public.member_history('6e000000-0000-0000-0000-000000000001') where kind = 'event'),
    1, 'a withdrawn registration is left out');

select pg_temp.act_as('1e000000-0000-0000-0000-000000000005');
select extensions.throws_ok(
    $$select * from public.member_history('6e000000-0000-0000-0000-000000000001')$$,
    '42501', 'Not allowed', 'another district cannot read the history');

select * from extensions.finish();
rollback;
