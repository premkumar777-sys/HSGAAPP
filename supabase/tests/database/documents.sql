begin;

create extension if not exists pgtap with schema extensions;

select extensions.plan(48);

-- Synthetic fixtures only.
insert into auth.users (id, email, raw_app_meta_data, raw_user_meta_data) values
    ('1d000000-0000-0000-0000-000000000001', 'admin@docs.test.invalid', '{}', '{}'),
    ('1d000000-0000-0000-0000-000000000002', 'district-one@docs.test.invalid', '{}', '{}'),
    ('1d000000-0000-0000-0000-000000000003', 'coordinator@docs.test.invalid', '{}', '{}'),
    ('1d000000-0000-0000-0000-000000000004', 'leader@docs.test.invalid', '{}', '{}'),
    ('1d000000-0000-0000-0000-000000000005', 'state@docs.test.invalid', '{}', '{}'),
    ('1d000000-0000-0000-0000-000000000006', 'district-two@docs.test.invalid', '{}', '{}'),
    ('1d000000-0000-0000-0000-000000000007', 'secretary@docs.test.invalid', '{}', '{}');

update public.profiles set display_name = 'Docs Leader' where id = '1d000000-0000-0000-0000-000000000004';
update public.profiles set display_name = 'Docs District Two' where id = '1d000000-0000-0000-0000-000000000006';

insert into public.organisations (id, name, code) values
    ('2d000000-0000-0000-0000-000000000001', 'Fictional Organisation Docs', 'DOC');
insert into public.districts (id, organisation_id, name, code) values
    ('3d000000-0000-0000-0000-000000000001', '2d000000-0000-0000-0000-000000000001', 'District Docs One', 'DD1'),
    ('3d000000-0000-0000-0000-000000000002', '2d000000-0000-0000-0000-000000000001', 'District Docs Two', 'DD2');
insert into public.schools (id, organisation_id, district_id, name, code) values
    ('4d000000-0000-0000-0000-000000000001', '2d000000-0000-0000-0000-000000000001',
     '3d000000-0000-0000-0000-000000000001', 'School Docs One', 'SD1');
insert into public.units (id, organisation_id, district_id, school_id, name, code, wing) values
    ('5d000000-0000-0000-0000-000000000001', '2d000000-0000-0000-0000-000000000001', '3d000000-0000-0000-0000-000000000001',
     '4d000000-0000-0000-0000-000000000001', 'Unit Docs One', 'UD1', 'scouts');
insert into public.members (id, organisation_id, district_id, school_id, unit_id, member_code,
                            full_name, gender, date_of_birth, consent_given_by, status) values
    ('6d000000-0000-0000-0000-000000000001', '2d000000-0000-0000-0000-000000000001', '3d000000-0000-0000-0000-000000000001',
     '4d000000-0000-0000-0000-000000000001', '5d000000-0000-0000-0000-000000000001', 'DOC-M1', 'Member Docs One',
     'male', '2013-01-01', 'guardian', 'active');

insert into public.user_assignments (user_id, role_id, organisation_id, district_id, school_id, unit_id)
select u.id, r.id, '2d000000-0000-0000-0000-000000000001', u.district, u.school, u.unit
from (values
    ('1d000000-0000-0000-0000-000000000001'::uuid, 'super_admin', null::uuid, null::uuid, null::uuid),
    ('1d000000-0000-0000-0000-000000000002'::uuid, 'district_official', '3d000000-0000-0000-0000-000000000001'::uuid, null, null),
    ('1d000000-0000-0000-0000-000000000003'::uuid, 'school_coordinator', '3d000000-0000-0000-0000-000000000001'::uuid,
     '4d000000-0000-0000-0000-000000000001'::uuid, null),
    ('1d000000-0000-0000-0000-000000000004'::uuid, 'scout_master', '3d000000-0000-0000-0000-000000000001'::uuid,
     '4d000000-0000-0000-0000-000000000001'::uuid, '5d000000-0000-0000-0000-000000000001'::uuid),
    ('1d000000-0000-0000-0000-000000000005'::uuid, 'state_official', null, null, null),
    ('1d000000-0000-0000-0000-000000000006'::uuid, 'district_official', '3d000000-0000-0000-0000-000000000002'::uuid, null, null),
    ('1d000000-0000-0000-0000-000000000007'::uuid, 'secretary', null, null, null)
) as u (id, role, district, school, unit)
join public.roles as r on r.code = u.role;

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

-- Types and access ---------------------------------------------------------------

set local role authenticated;
select pg_temp.act_as('1d000000-0000-0000-0000-000000000004');
select extensions.is((select count(*) from public.document_types), 15::bigint, 'signed-in users see the document types');
select extensions.throws_ok($$select * from public.documents$$, '42501', null, 'documents are not readable directly');
select extensions.throws_ok($$select * from public.document_versions$$, '42501', null, 'versions are not readable directly');
reset role;

set local role anon;
select extensions.throws_ok($$select * from public.list_documents()$$, '42501', null, 'anonymous visitors cannot list documents');
reset role;

-- Upload ------------------------------------------------------------------------------

set local role authenticated;
select pg_temp.act_as('1d000000-0000-0000-0000-000000000004');
insert into pg_temp.ids
select 'consent', document_id, version_id
from public.begin_document_upload(null, 'member', '6d000000-0000-0000-0000-000000000001', 'member_guardian_consent',
    '', '2026-06-01', '2027-05-31', false, 'C:\fakepath\consent form.pdf', 'application/pdf', 2048);
select extensions.is((select count(*) from pg_temp.ids), 1::bigint, 'a unit leader starts an upload for their member');
select extensions.is((select count(*) from public.list_documents('member', '6d000000-0000-0000-0000-000000000001')),
    0::bigint, 'nothing is listed before the file arrives');
select extensions.throws_ok(
    $$select public.finish_document_upload((select version_id from pg_temp.ids where name = 'consent'))$$,
    '22023', 'The file has not arrived. Upload it again.', 'finishing needs the file in Storage');
reset role;
select pg_temp.put_file((select version_id from pg_temp.ids where name = 'consent'), 2048, 'image/png');
set local role authenticated;
select pg_temp.act_as('1d000000-0000-0000-0000-000000000004');
select extensions.throws_ok(
    $$select public.finish_document_upload((select version_id from pg_temp.ids where name = 'consent'))$$,
    '22023', 'The uploaded file does not match what was declared. Upload it again.',
    'a file of another type than declared is refused');
reset role;
update storage.objects set metadata = '{"size": 2048, "mimetype": "application/pdf"}'
where name = (select storage_path from public.document_versions where id = (select version_id from pg_temp.ids where name = 'consent'));
set local role authenticated;
select pg_temp.act_as('1d000000-0000-0000-0000-000000000004');
select extensions.lives_ok(
    $$select public.finish_document_upload((select version_id from pg_temp.ids where name = 'consent'))$$,
    'the upload finishes once the file is in place');
select extensions.is(
    (select (title, file_name, version_no, can_open, can_manage)::text
     from public.list_documents('member', '6d000000-0000-0000-0000-000000000001')),
    '("Guardian consent form","consent form.pdf",1,t,t)',
    'listed with the type as title, the file name without its folder, version 1');
reset role;
select extensions.is(
    (select count(*) from public.audit_events
     where action = 'document.uploaded' and entity_id = (select document_id from pg_temp.ids where name = 'consent')
       and actor_user_id = '1d000000-0000-0000-0000-000000000004'),
    1::bigint, 'the upload is audited');
select extensions.is(
    private.audit_entity_label('document', (select document_id from pg_temp.ids where name = 'consent'), '{}'),
    'Guardian consent form: Member Docs One (DOC-M1)', 'the audit log names the document');

-- Validation -----------------------------------------------------------------------

set local role authenticated;
select pg_temp.act_as('1d000000-0000-0000-0000-000000000004');
select extensions.throws_ok($$select * from public.begin_document_upload(null, 'school', '4d000000-0000-0000-0000-000000000001',
    'school_other', 'Letter', null, null, false, 'a.pdf', 'application/pdf', 10)$$,
    '42501', 'You are not allowed to add documents here.', 'a unit leader cannot add school documents');
select pg_temp.act_as('1d000000-0000-0000-0000-000000000003');
select extensions.lives_ok($$select * from public.begin_document_upload(null, 'school', '4d000000-0000-0000-0000-000000000001',
    'school_other', 'Letter', null, null, false, 'a.pdf', 'application/pdf', 10)$$,
    'the school coordinator can');
select extensions.throws_ok($$select * from public.begin_document_upload(null, 'school', '4d000000-0000-0000-0000-000000000001',
    'member_other', 'Letter', null, null, false, 'a.pdf', 'application/pdf', 10)$$,
    '22023', 'Choose a document type for this record.', 'the type must suit the record');
select extensions.throws_ok($$select * from public.begin_document_upload(null, 'member', '6d000000-0000-0000-0000-000000000001',
    'member_medical_fitness', '', '2026-01-01', null, false, 'a.pdf', 'application/pdf', 10)$$,
    '22023', 'Enter the expiry date for this document.', 'some types need an expiry date');
select extensions.throws_ok($$select * from public.begin_document_upload(null, 'member', '6d000000-0000-0000-0000-000000000001',
    'member_other', '', null, null, false, 'a.exe', 'application/x-msdownload', 10)$$,
    '22023', 'Upload a PDF, JPEG, PNG or WebP file.', 'only PDF and images');
select extensions.throws_ok($$select * from public.begin_document_upload(null, 'member', '6d000000-0000-0000-0000-000000000001',
    'member_other', '', null, null, false, 'a.pdf', 'application/pdf', 10485761)$$,
    '22023', 'Files can be up to 10 MB.', 'files up to 10 MB');
select extensions.throws_ok($$select * from public.begin_document_upload(null, 'member', '6d000000-0000-0000-0000-000000000001',
    'member_other', '', '2026-05-01', '2026-04-01', false, 'a.pdf', 'application/pdf', 10)$$,
    '22023', 'The expiry date cannot be before the issue date.', 'expiry on or after issue');
select pg_temp.act_as('1d000000-0000-0000-0000-000000000005');
select extensions.throws_ok($$select * from public.begin_document_upload(null, 'member', '6d000000-0000-0000-0000-000000000001',
    'member_other', '', null, null, false, 'a.pdf', 'application/pdf', 10)$$,
    '42501', 'You are not allowed to add documents here.', 'a state official (read only) cannot upload');
reset role;

-- Who sees what ------------------------------------------------------------------------

set local role authenticated;
select pg_temp.act_as('1d000000-0000-0000-0000-000000000005');
select extensions.is(
    (select (can_open, can_manage)::text from public.list_documents('member', '6d000000-0000-0000-0000-000000000001')),
    '(t,f)', 'a state official can open but not manage');
select pg_temp.act_as('1d000000-0000-0000-0000-000000000006');
select extensions.throws_ok($$select * from public.list_documents('member', '6d000000-0000-0000-0000-000000000001')$$,
    '42501', 'You are not allowed to see these documents.', 'another district cannot see the member''s documents');
select extensions.is((select count(*) from public.list_documents()), 0::bigint,
    'and none appear in their all-documents list');
select pg_temp.act_as('1d000000-0000-0000-0000-000000000007');
select extensions.is((select count(*) from public.list_documents()), 0::bigint,
    'a secretary (no document permission) sees none');
reset role;

-- Restricted documents ----------------------------------------------------------------

set local role authenticated;
select pg_temp.act_as('1d000000-0000-0000-0000-000000000004');
insert into pg_temp.ids
select 'medical', document_id, version_id
from public.begin_document_upload(null, 'member', '6d000000-0000-0000-0000-000000000001', 'member_medical_fitness',
    'Fitness note', '2026-06-01', '2027-01-10', false, 'medical.pdf', 'application/pdf', 4096);
reset role;
select pg_temp.put_file((select version_id from pg_temp.ids where name = 'medical'), 4096, 'application/pdf');
set local role authenticated;
select pg_temp.act_as('1d000000-0000-0000-0000-000000000004');
select public.finish_document_upload((select version_id from pg_temp.ids where name = 'medical'));
select extensions.is(
    (select (title is null, file_name is null, sensitive, can_open)::text
     from public.list_documents('member', '6d000000-0000-0000-0000-000000000001')
     where type_code = 'member_medical_fitness'),
    '(t,t,t,f)', 'a unit leader can upload a medical certificate but sees it only as restricted');
select extensions.throws_ok(
    $$select * from public.authorise_document_download((select document_id from pg_temp.ids where name = 'medical'))$$,
    '42501', 'You are not allowed to open this document.', 'and cannot download it');
select pg_temp.act_as('1d000000-0000-0000-0000-000000000002');
select extensions.is(
    (select file_name from public.authorise_document_download((select document_id from pg_temp.ids where name = 'medical'))),
    'medical.pdf', 'the district official can open it');
reset role;
select extensions.is(
    (select count(*) from public.audit_events
     where action = 'document.downloaded' and entity_id = (select document_id from pg_temp.ids where name = 'medical')
       and actor_user_id = '1d000000-0000-0000-0000-000000000002'),
    1::bigint, 'downloads are audited');
select extensions.is(
    (select details ? 'file_name' from public.audit_events
     where action = 'document.uploaded' and entity_id = (select document_id from pg_temp.ids where name = 'medical')),
    false, 'a restricted document''s file name is kept out of the audit log');

-- Replace, history, correct -----------------------------------------------------------

set local role authenticated;
select pg_temp.act_as('1d000000-0000-0000-0000-000000000002');
insert into pg_temp.ids
select 'consent-v2', document_id, version_id
from public.begin_document_upload((select document_id from pg_temp.ids where name = 'consent'), null, null, null,
    '', '2026-12-01', '2027-11-30', null, 'consent renewed.pdf', 'application/pdf', 3000);
select extensions.is(public.document_upload_path((select version_id from pg_temp.ids where name = 'consent-v2')) is not null,
    true, 'the uploader gets the upload path');
select pg_temp.act_as('1d000000-0000-0000-0000-000000000004');
select extensions.is(public.document_upload_path((select version_id from pg_temp.ids where name = 'consent-v2')), null,
    'nobody else does');
reset role;
select pg_temp.put_file((select version_id from pg_temp.ids where name = 'consent-v2'), 3000, 'application/pdf');
set local role authenticated;
select pg_temp.act_as('1d000000-0000-0000-0000-000000000002');
select public.finish_document_upload((select version_id from pg_temp.ids where name = 'consent-v2'));
select extensions.is(
    (select (version_no, file_name, expiry_date)::text
     from public.list_documents('member', '6d000000-0000-0000-0000-000000000001') where type_code = 'member_guardian_consent'),
    '(2,"consent renewed.pdf",2027-11-30)', 'replacing makes the new file and dates current');
select extensions.is(
    (select string_agg(version_no::text || ':' || is_current::text, ',' order by version_no)
     from public.list_document_versions((select document_id from pg_temp.ids where name = 'consent'))),
    '1:false,2:true', 'both versions are kept');
reset role;
select extensions.is(
    (select details -> 'new' ->> 'expiry_date' from public.audit_events
     where action = 'document.replaced' and entity_id = (select document_id from pg_temp.ids where name = 'consent')),
    '2027-11-30', 'the replacement is audited with the changed dates');

set local role authenticated;
select pg_temp.act_as('1d000000-0000-0000-0000-000000000002');
select public.update_document_details((select document_id from pg_temp.ids where name = 'medical'),
    'Fitness note', '2026-06-01', '2027-01-20', false);
select extensions.is(
    (select (expiry_date, sensitive)::text from public.list_documents('member', '6d000000-0000-0000-0000-000000000001')
     where type_code = 'member_medical_fitness'),
    '(2027-01-20,t)', 'details can be corrected; a medical certificate stays restricted');
reset role;

-- Leaders' own documents ---------------------------------------------------------

set local role authenticated;
select pg_temp.act_as('1d000000-0000-0000-0000-000000000004');
insert into pg_temp.ids
select 'training', document_id, version_id
from public.begin_document_upload(null, 'leader', '1d000000-0000-0000-0000-000000000004', 'leader_training',
    'Basic course', '2025-01-15', null, false, 'basic.jpg', 'image/jpeg', 5000);
reset role;
select pg_temp.put_file((select version_id from pg_temp.ids where name = 'training'), 5000, 'image/jpeg');
set local role authenticated;
select pg_temp.act_as('1d000000-0000-0000-0000-000000000004');
select extensions.lives_ok($$select public.finish_document_upload((select version_id from pg_temp.ids where name = 'training'))$$,
    'a leader uploads their own training certificate');
select pg_temp.act_as('1d000000-0000-0000-0000-000000000002');
select extensions.is(
    (select owner_name from public.list_documents() where type_code = 'leader_training'),
    'Docs Leader', 'their district official sees it');
select extensions.is(
    (select count(*) from public.document_leader_options() where user_id = '1d000000-0000-0000-0000-000000000004'),
    1::bigint, 'and can choose that leader when adding a document');
select extensions.is(
    (select count(*) from public.document_leader_options() where user_id = '1d000000-0000-0000-0000-000000000006'),
    0::bigint, 'but not a leader in another district');
select pg_temp.act_as('1d000000-0000-0000-0000-000000000006');
select extensions.is((select count(*) from public.list_documents() where type_code = 'leader_training'), 0::bigint,
    'another district does not see it');
reset role;

-- Expiry alerts ---------------------------------------------------------------------

-- Leave out documents already in the local database (made while trying the
-- app), so the counts below are this test's own. Rolled back at the end.
update public.documents set status = 'archived'
where id not in (select document_id from pg_temp.ids where document_id is not null);

select extensions.is(private.send_document_expiry_alerts('2026-12-31'), 1,
    'a document expiring within 30 days is alerted');
select extensions.is(
    (select count(*) from public.notifications
     where kind = 'document_expiry' and user_id in (
        '1d000000-0000-0000-0000-000000000001', '1d000000-0000-0000-0000-000000000002',
        '1d000000-0000-0000-0000-000000000003', '1d000000-0000-0000-0000-000000000004')),
    4::bigint, 'one summary each to those who manage the member''s documents');
select extensions.is(
    (select count(*) from public.notifications
     where kind = 'document_expiry' and user_id in ('1d000000-0000-0000-0000-000000000005', '1d000000-0000-0000-0000-000000000006')),
    0::bigint, 'not to read-only officials or other districts');
select extensions.is(private.send_document_expiry_alerts('2026-12-31'), 0, 'the same stage is not alerted twice');
select extensions.is(private.send_document_expiry_alerts('2027-01-25'), 1, 'it is alerted again once expired');

-- Archive -------------------------------------------------------------------------------

set local role authenticated;
select pg_temp.act_as('1d000000-0000-0000-0000-000000000004');
select extensions.throws_ok($$select public.archive_document((select document_id from pg_temp.ids where name = 'consent'), 'x')$$,
    '22023', 'Give a reason (3 to 300 characters).', 'archiving needs a reason');
select public.archive_document((select document_id from pg_temp.ids where name = 'consent'), 'Member left the unit');
select extensions.is(
    (select string_agg(type_code, ',') from public.list_documents('member', '6d000000-0000-0000-0000-000000000001', 'archived')),
    'member_guardian_consent', 'an archived document moves to the archived list');
select extensions.throws_ok(
    $$select * from public.begin_document_upload((select document_id from pg_temp.ids where name = 'consent'), null, null, null,
      '', null, null, null, 'b.pdf', 'application/pdf', 10)$$,
    '22023', 'Only a current document can be replaced.', 'an archived document cannot be replaced');
reset role;

select * from extensions.finish();
rollback;
