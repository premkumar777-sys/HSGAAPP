-- Document management (PRD §20): files against schools, members and unit
-- leaders, with type, issue and expiry dates, versions, restricted
-- (sensitive) documents, expiry alerts and audited upload / download /
-- replace. Vendors, camps, events, projects and finance records get
-- documents with those modules.
--
-- Files live in the private Storage bucket "documents". Clients have no
-- Storage policy at all: every upload and download goes through the
-- document-file Edge Function, which first calls the functions below with
-- the caller's own token (permission check and audit), then hands out a
-- short-lived signed link.
--
-- Upload: begin_document_upload → document-file (signed upload link) →
-- upload → finish_document_upload (checks the stored file, makes it the
-- current version, audits).

-- ---------------------------------------------------------------------------
-- 1. Permissions
-- ---------------------------------------------------------------------------

insert into public.permissions (code, description) values
    ('documents.read', 'See documents and download those that are not restricted'),
    ('documents.manage', 'Upload, replace, correct and archive documents'),
    ('documents.sensitive', 'Open restricted documents (medical, police verification and similar)');

insert into public.role_permissions (role_id, permission_id)
select r.id, p.id
from (values
    ('super_admin', 'documents.read'), ('super_admin', 'documents.manage'), ('super_admin', 'documents.sensitive'),
    ('state_official', 'documents.read'),
    ('district_official', 'documents.read'), ('district_official', 'documents.manage'),
    ('district_official', 'documents.sensitive'),
    ('school_coordinator', 'documents.read'), ('school_coordinator', 'documents.manage'),
    ('school_coordinator', 'documents.sensitive'),
    ('scout_master', 'documents.read'), ('scout_master', 'documents.manage'),
    ('guide_captain', 'documents.read'), ('guide_captain', 'documents.manage')
) as grant_row (role_code, permission_code)
join public.roles as r on r.code = grant_row.role_code
join public.permissions as p on p.code = grant_row.permission_code;

-- ---------------------------------------------------------------------------
-- 2. Storage bucket (private; no client policies)
-- ---------------------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('documents', 'documents', false, 10485760,
        array['application/pdf', 'image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

-- ---------------------------------------------------------------------------
-- 3. Document types
-- ---------------------------------------------------------------------------

create table public.document_types (
    code text primary key,
    name text not null,
    applies_to text not null,
    -- Restricted by default; cannot be made unrestricted.
    sensitive boolean not null default false,
    expiry_required boolean not null default false,
    sort_order integer not null default 100,
    active boolean not null default true,
    constraint document_types_applies_to_valid check (applies_to in ('school', 'member', 'leader'))
);

insert into public.document_types (code, name, applies_to, sensitive, expiry_required, sort_order) values
    ('school_recognition', 'School recognition / affiliation letter', 'school', false, false, 10),
    ('school_hsga_registration', 'HSGA school registration form', 'school', false, false, 20),
    ('school_fire_safety', 'Fire safety certificate', 'school', false, true, 30),
    ('school_other', 'Other school document', 'school', false, false, 90),
    ('member_guardian_consent', 'Guardian consent form', 'member', false, false, 10),
    ('member_medical_fitness', 'Medical fitness certificate', 'member', true, true, 20),
    ('member_camp_permission', 'Camp permission letter', 'member', false, false, 30),
    ('member_other', 'Other member document', 'member', false, false, 90),
    ('leader_training', 'Leader training certificate (Basic / Advanced)', 'leader', false, false, 10),
    ('leader_appointment', 'Appointment letter / warrant', 'leader', false, true, 20),
    ('leader_police_verification', 'Police verification', 'leader', true, true, 30),
    ('leader_other', 'Other leader document', 'leader', false, false, 90);

alter table public.document_types enable row level security;
revoke all on public.document_types from public, anon, authenticated;
grant select on public.document_types to authenticated;
create policy document_types_read on public.document_types for select to authenticated
    using (private.is_active_user());

-- ---------------------------------------------------------------------------
-- 4. Documents and versions (no client access: functions only)
-- ---------------------------------------------------------------------------

create table public.documents (
    id uuid primary key default gen_random_uuid(),
    organisation_id uuid not null references public.organisations (id) on delete restrict,
    owner_type text not null,
    school_id uuid references public.schools (id) on delete restrict,
    member_id uuid references public.members (id) on delete restrict,
    leader_user_id uuid references auth.users (id) on delete restrict,
    type_code text not null references public.document_types (code),
    title text not null,
    issue_date date,
    expiry_date date,
    sensitive boolean not null default false,
    -- pending: created, first file not uploaded yet (never listed).
    status text not null default 'pending',
    current_version_id uuid,
    expiry_alert_stage text,
    created_by uuid references auth.users (id) on delete set null,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),
    archived_at timestamptz,
    archived_by uuid references auth.users (id) on delete set null,
    archive_reason text,
    constraint documents_owner_valid check (
        (owner_type = 'school' and school_id is not null and member_id is null and leader_user_id is null)
        or (owner_type = 'member' and member_id is not null and school_id is null and leader_user_id is null)
        or (owner_type = 'leader' and leader_user_id is not null and school_id is null and member_id is null)),
    constraint documents_status_valid check (status in ('pending', 'active', 'archived')),
    constraint documents_title_length check (char_length(btrim(title)) between 1 and 120),
    constraint documents_dates_valid check (expiry_date is null or issue_date is null or expiry_date >= issue_date),
    constraint documents_alert_stage_valid check (expiry_alert_stage is null or expiry_alert_stage in ('due', 'expired'))
);

create index documents_school_idx on public.documents (school_id) where school_id is not null;
create index documents_member_idx on public.documents (member_id) where member_id is not null;
create index documents_leader_idx on public.documents (leader_user_id) where leader_user_id is not null;
create index documents_expiry_idx on public.documents (expiry_date) where status = 'active' and expiry_date is not null;

create table public.document_versions (
    id uuid primary key default gen_random_uuid(),
    document_id uuid not null references public.documents (id) on delete restrict,
    -- Numbered when the file is in place.
    version_no integer,
    storage_path text not null unique,
    file_name text not null,
    mime_type text not null,
    size_bytes integer not null,
    -- The details this file carries; copied to the document when it becomes current.
    title text not null,
    issue_date date,
    expiry_date date,
    status text not null default 'pending',
    uploaded_by uuid references auth.users (id) on delete set null,
    created_at timestamptz not null default now(),
    completed_at timestamptz,
    constraint document_versions_status_valid check (status in ('pending', 'ready')),
    constraint document_versions_mime_valid
        check (mime_type in ('application/pdf', 'image/jpeg', 'image/png', 'image/webp')),
    constraint document_versions_size_valid check (size_bytes between 1 and 10485760),
    constraint document_versions_file_name_length check (char_length(file_name) between 1 and 120),
    constraint document_versions_number_unique unique (document_id, version_no)
);

create index document_versions_document_idx on public.document_versions (document_id, version_no desc);
create index document_versions_pending_idx on public.document_versions (uploaded_by, created_at) where status = 'pending';

alter table public.documents
    add constraint documents_current_version_fk
    foreign key (current_version_id) references public.document_versions (id) on delete restrict;

alter table public.documents enable row level security;
alter table public.document_versions enable row level security;
revoke all on public.documents, public.document_versions from public, anon, authenticated;

alter table public.notifications drop constraint notifications_kind_valid;
alter table public.notifications add constraint notifications_kind_valid
    check (kind in ('attendance_exception', 'security_alert', 'document_expiry'));

-- ---------------------------------------------------------------------------
-- 5. Who may do what
-- ---------------------------------------------------------------------------

/** Whether the caller holds the permission over a school, member or leader. Leaders may read and manage their own documents. */
create function private.can_on_document_owner(p_permission text, p_owner_type text, p_owner_id uuid)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
    if p_owner_id is null or not private.is_active_user() then
        return false;
    end if;
    if p_owner_type = 'school' then
        return exists (
            select 1 from public.schools as s
            where s.id = p_owner_id
              and private.has_permission_over(p_permission, s.organisation_id, s.district_id, s.id, null));
    elsif p_owner_type = 'member' then
        return exists (
            select 1 from public.members as m
            where m.id = p_owner_id
              and private.has_permission_over(p_permission, m.organisation_id, m.district_id, m.school_id, m.unit_id));
    elsif p_owner_type = 'leader' then
        if p_owner_id = auth.uid() then
            return p_permission in ('documents.read', 'documents.manage', 'documents.sensitive');
        end if;
        return exists (
            select 1
            from public.user_assignments as a
            join public.roles as r on r.id = a.role_id
            where a.user_id = p_owner_id
              and r.code <> 'member'
              and private.has_permission_over(p_permission, a.organisation_id, a.district_id, a.school_id, a.unit_id));
    end if;
    return false;
end;
$$;

/** Whether the caller may open a document's files (restricted ones need documents.sensitive). */
create function private.can_open_document(p_document public.documents)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
    select private.can_on_document_owner('documents.read', p_document.owner_type,
               coalesce(p_document.school_id, p_document.member_id, p_document.leader_user_id))
       and (not p_document.sensitive
            or private.can_on_document_owner('documents.sensitive', p_document.owner_type,
                   coalesce(p_document.school_id, p_document.member_id, p_document.leader_user_id)));
$$;

revoke all on function private.can_on_document_owner(text, text, uuid) from public, anon, authenticated;
revoke all on function private.can_open_document(public.documents) from public, anon, authenticated;

create function private.document_label(p_document_id uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
    select t.name || ': ' || coalesce(s.name, m.full_name || ' (' || m.member_code || ')', p.display_name, 'unknown')
    from public.documents as d
    join public.document_types as t on t.code = d.type_code
    left join public.schools as s on s.id = d.school_id
    left join public.members as m on m.id = d.member_id
    left join public.profiles as p on p.id = d.leader_user_id
    where d.id = p_document_id;
$$;

revoke all on function private.document_label(uuid) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 6. Listing
-- ---------------------------------------------------------------------------

/**
 * Documents the caller may see: those of one school, member or leader, or
 * (no owner) all in the caller's area. p_view: 'active', 'archived' or
 * 'expiring' (active, expiring within 30 days or expired). Restricted
 * documents the caller may not open are listed without title or file name.
 */
create function public.list_documents(
    p_owner_type text default null,
    p_owner_id uuid default null,
    p_view text default 'active'
)
returns table (
    id uuid,
    owner_type text,
    owner_id uuid,
    owner_name text,
    owner_detail text,
    type_code text,
    type_name text,
    title text,
    issue_date date,
    expiry_date date,
    sensitive boolean,
    can_open boolean,
    can_manage boolean,
    status text,
    version_no integer,
    file_name text,
    mime_type text,
    size_bytes integer,
    uploaded_by_name text,
    uploaded_at timestamptz,
    archive_reason text
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
    v_today date := (now() at time zone 'Asia/Kolkata')::date;
begin
    if not private.is_active_user() then
        raise exception 'Not signed in' using errcode = '42501';
    end if;
    if p_view is null or p_view not in ('active', 'archived', 'expiring') then
        raise exception 'Choose active, archived or expiring documents.' using errcode = '22023';
    end if;
    if (p_owner_type is null) <> (p_owner_id is null)
       or (p_owner_type is not null and p_owner_type not in ('school', 'member', 'leader')) then
        raise exception 'Choose a school, member or leader.' using errcode = '22023';
    end if;
    if p_owner_type is not null and not private.can_on_document_owner('documents.read', p_owner_type, p_owner_id) then
        raise exception 'You are not allowed to see these documents.' using errcode = '42501';
    end if;

    return query
    with visible as (
        select d.*, private.can_open_document(d) as may_open,
               private.can_on_document_owner('documents.manage', d.owner_type,
                   coalesce(d.school_id, d.member_id, d.leader_user_id)) as may_manage
        from public.documents as d
        where d.status <> 'pending'
          and (p_owner_type is null
               or (p_owner_type = 'school' and d.school_id = p_owner_id)
               or (p_owner_type = 'member' and d.member_id = p_owner_id)
               or (p_owner_type = 'leader' and d.leader_user_id = p_owner_id))
          and case p_view
                  when 'archived' then d.status = 'archived'
                  when 'expiring' then d.status = 'active' and d.expiry_date <= v_today + 30
                  else d.status = 'active'
              end
          and (p_owner_type is not null
               or private.can_on_document_owner('documents.read', d.owner_type,
                      coalesce(d.school_id, d.member_id, d.leader_user_id)))
    )
    select v.id, v.owner_type, coalesce(v.school_id, v.member_id, v.leader_user_id),
           coalesce(s.name, m.full_name, lp.display_name),
           case v.owner_type
               when 'school' then sd.name
               when 'member' then m.member_code || ' · ' || mu.name || ', ' || ms.name
               else (select string_agg(distinct r.name, ', ')
                     from public.user_assignments as a join public.roles as r on r.id = a.role_id
                     where a.user_id = v.leader_user_id)
           end,
           v.type_code, t.name,
           case when v.may_open then v.title end,
           v.issue_date, v.expiry_date, v.sensitive, v.may_open, v.may_manage, v.status,
           cv.version_no,
           case when v.may_open then cv.file_name end,
           cv.mime_type, cv.size_bytes,
           coalesce(up.display_name, 'Unknown'), cv.completed_at, v.archive_reason
    from visible as v
    join public.document_types as t on t.code = v.type_code
    left join public.document_versions as cv on cv.id = v.current_version_id
    left join public.profiles as up on up.id = cv.uploaded_by
    left join public.schools as s on s.id = v.school_id
    left join public.districts as sd on sd.id = s.district_id
    left join public.members as m on m.id = v.member_id
    left join public.units as mu on mu.id = m.unit_id
    left join public.schools as ms on ms.id = m.school_id
    left join public.profiles as lp on lp.id = v.leader_user_id
    order by case when p_view = 'expiring' then v.expiry_date end nulls last,
             coalesce(s.name, m.full_name, lp.display_name), t.sort_order, cv.completed_at desc;
end;
$$;

/** Every uploaded version of a document the caller may open, newest first. */
create function public.list_document_versions(p_document_id uuid)
returns table (
    id uuid,
    version_no integer,
    file_name text,
    mime_type text,
    size_bytes integer,
    title text,
    issue_date date,
    expiry_date date,
    uploaded_by_name text,
    uploaded_at timestamptz,
    is_current boolean
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
    v_document public.documents;
begin
    select * into v_document from public.documents where documents.id = p_document_id;
    if v_document.id is null or not private.can_open_document(v_document) then
        raise exception 'You are not allowed to see this document.' using errcode = '42501';
    end if;
    return query
    select dv.id, dv.version_no, dv.file_name, dv.mime_type, dv.size_bytes, dv.title, dv.issue_date, dv.expiry_date,
           coalesce(p.display_name, 'Unknown'), dv.completed_at, dv.id = v_document.current_version_id
    from public.document_versions as dv
    left join public.profiles as p on p.id = dv.uploaded_by
    where dv.document_id = p_document_id and dv.status = 'ready'
    order by dv.version_no desc;
end;
$$;

/** Leaders (anyone with a role other than member) the caller may manage documents for. */
create function public.document_leader_options()
returns table (user_id uuid, display_name text, roles text)
language sql
stable
security definer
set search_path = ''
as $$
    select p.id, coalesce(nullif(p.display_name, ''), 'Unnamed user'), string_agg(distinct r.name, ', ')
    from public.user_assignments as a
    join public.roles as r on r.id = a.role_id
    join public.profiles as p on p.id = a.user_id
    join auth.users as u on u.id = a.user_id
    where r.code <> 'member'
      and u.deleted_at is null
      and private.can_on_document_owner('documents.manage', 'leader', a.user_id)
    group by p.id, p.display_name
    order by 2;
$$;

-- ---------------------------------------------------------------------------
-- 7. Upload and replace
-- ---------------------------------------------------------------------------

/**
 * Starts an upload: a new document (p_document_id null) or a new version of
 * an active one. Returns the version to upload into; nothing is listed until
 * finish_document_upload succeeds.
 */
create function public.begin_document_upload(
    p_document_id uuid,
    p_owner_type text,
    p_owner_id uuid,
    p_type_code text,
    p_title text,
    p_issue_date date,
    p_expiry_date date,
    p_sensitive boolean,
    p_file_name text,
    p_mime_type text,
    p_size_bytes integer
)
returns table (document_id uuid, version_id uuid)
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_document public.documents;
    v_type public.document_types;
    v_org uuid;
    v_version uuid := gen_random_uuid();
    v_file_name text := left(btrim(regexp_replace(coalesce(p_file_name, ''), '^.*[\\/]', '')), 120);
    v_title text := btrim(coalesce(p_title, ''));
begin
    if not private.is_active_user() then
        raise exception 'Not signed in' using errcode = '42501';
    end if;

    if p_document_id is not null then
        select * into v_document from public.documents where id = p_document_id for update;
        if v_document.id is null
           or not private.can_on_document_owner('documents.manage', v_document.owner_type,
                      coalesce(v_document.school_id, v_document.member_id, v_document.leader_user_id))
           or (v_document.sensitive and not private.can_open_document(v_document)) then
            raise exception 'You are not allowed to replace this document.' using errcode = '42501';
        end if;
        if v_document.status <> 'active' then
            raise exception 'Only a current document can be replaced.' using errcode = '22023';
        end if;
        select * into v_type from public.document_types where code = v_document.type_code;
        if v_title = '' then
            v_title := v_document.title;
        end if;
    else
        if p_owner_type is null or p_owner_type not in ('school', 'member', 'leader') then
            raise exception 'Choose a school, member or leader.' using errcode = '22023';
        end if;
        if not private.can_on_document_owner('documents.manage', p_owner_type, p_owner_id) then
            raise exception 'You are not allowed to add documents here.' using errcode = '42501';
        end if;
        select * into v_type from public.document_types where code = p_type_code and active;
        if v_type.code is null or v_type.applies_to <> p_owner_type then
            raise exception 'Choose a document type for this record.' using errcode = '22023';
        end if;
        if v_title = '' then
            v_title := v_type.name;
        end if;
    end if;

    if char_length(v_title) > 120 then
        raise exception 'Keep the title to 120 characters.' using errcode = '22023';
    end if;
    if v_type.expiry_required and p_expiry_date is null then
        raise exception 'Enter the expiry date for this document.' using errcode = '22023';
    end if;
    if p_expiry_date is not null and p_issue_date is not null and p_expiry_date < p_issue_date then
        raise exception 'The expiry date cannot be before the issue date.' using errcode = '22023';
    end if;
    if p_issue_date is not null and p_issue_date > (now() at time zone 'Asia/Kolkata')::date then
        raise exception 'The issue date cannot be in the future.' using errcode = '22023';
    end if;
    if v_file_name = '' then
        raise exception 'Choose a file.' using errcode = '22023';
    end if;
    if p_mime_type is null or p_mime_type not in ('application/pdf', 'image/jpeg', 'image/png', 'image/webp') then
        raise exception 'Upload a PDF, JPEG, PNG or WebP file.' using errcode = '22023';
    end if;
    if p_size_bytes is null or p_size_bytes < 1 or p_size_bytes > 10485760 then
        raise exception 'Files can be up to 10 MB.' using errcode = '22023';
    end if;
    if (select count(*) from public.document_versions
        where uploaded_by = auth.uid() and status = 'pending' and created_at > now() - interval '1 hour') >= 20 then
        raise exception 'Too many unfinished uploads. Try again later.' using errcode = '54000';
    end if;

    if v_document.id is null then
        v_org := case p_owner_type
            when 'school' then (select organisation_id from public.schools where id = p_owner_id)
            when 'member' then (select organisation_id from public.members where id = p_owner_id)
            else coalesce(
                (select a.organisation_id from public.user_assignments as a
                 where a.user_id = p_owner_id
                   and (p_owner_id = auth.uid()
                        or private.has_permission_over('documents.manage', a.organisation_id, a.district_id,
                                                       a.school_id, a.unit_id))
                 order by a.created_at limit 1),
                (select a.organisation_id from public.user_assignments as a
                 where a.user_id = p_owner_id order by a.created_at limit 1))
        end;
        insert into public.documents (organisation_id, owner_type, school_id, member_id, leader_user_id,
                                      type_code, title, issue_date, expiry_date, sensitive, created_by)
        values (v_org, p_owner_type,
                case when p_owner_type = 'school' then p_owner_id end,
                case when p_owner_type = 'member' then p_owner_id end,
                case when p_owner_type = 'leader' then p_owner_id end,
                v_type.code, v_title, p_issue_date, p_expiry_date,
                v_type.sensitive or coalesce(p_sensitive, false), auth.uid())
        returning * into v_document;
    end if;

    insert into public.document_versions (id, document_id, storage_path, file_name, mime_type, size_bytes,
                                          title, issue_date, expiry_date, uploaded_by)
    values (v_version, v_document.id,
            v_document.organisation_id::text || '/' || v_document.id::text || '/' || v_version::text,
            v_file_name, p_mime_type, p_size_bytes, v_title, p_issue_date, p_expiry_date, auth.uid());

    return query select v_document.id, v_version;
end;
$$;

/** For the document-file Edge Function: where the caller's own unfinished upload goes. */
create function public.document_upload_path(p_version_id uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
    select dv.storage_path
    from public.document_versions as dv
    where dv.id = p_version_id
      and dv.uploaded_by = auth.uid()
      and dv.status = 'pending'
      and dv.created_at > now() - interval '1 hour'
      and private.is_active_user();
$$;

/** Checks the uploaded file and makes it the document's current version. */
create function public.finish_document_upload(p_version_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_version public.document_versions;
    v_document public.documents;
    v_object record;
    v_number integer;
    v_first boolean;
begin
    if not private.is_active_user() then
        raise exception 'Not signed in' using errcode = '42501';
    end if;

    select * into v_version from public.document_versions where id = p_version_id for update;
    if v_version.id is null or v_version.uploaded_by is distinct from auth.uid() then
        raise exception 'Upload not found.' using errcode = '42501';
    end if;
    if v_version.status <> 'pending' then
        raise exception 'This upload is already finished.' using errcode = '22023';
    end if;

    select * into v_document from public.documents where id = v_version.document_id for update;
    if not private.can_on_document_owner('documents.manage', v_document.owner_type,
               coalesce(v_document.school_id, v_document.member_id, v_document.leader_user_id)) then
        raise exception 'You are not allowed to add documents here.' using errcode = '42501';
    end if;
    if v_document.status = 'archived' then
        raise exception 'Only a current document can be replaced.' using errcode = '22023';
    end if;

    select (o.metadata ->> 'size')::bigint as size, o.metadata ->> 'mimetype' as mimetype
    into v_object
    from storage.objects as o
    where o.bucket_id = 'documents' and o.name = v_version.storage_path;
    if not found then
        raise exception 'The file has not arrived. Upload it again.' using errcode = '22023';
    end if;
    if v_object.size is null or v_object.size < 1 or v_object.size > 10485760
       or v_object.mimetype is distinct from v_version.mime_type then
        raise exception 'The uploaded file does not match what was declared. Upload it again.' using errcode = '22023';
    end if;

    select coalesce(max(version_no), 0) + 1 into v_number
    from public.document_versions where document_id = v_document.id;
    v_first := v_document.status = 'pending';

    update public.document_versions
    set status = 'ready', version_no = v_number, completed_at = now(), size_bytes = v_object.size
    where id = v_version.id;

    update public.documents
    set status = 'active',
        current_version_id = v_version.id,
        title = v_version.title,
        issue_date = v_version.issue_date,
        expiry_date = v_version.expiry_date,
        expiry_alert_stage = case when expiry_date is not distinct from v_version.expiry_date
                                  then expiry_alert_stage end,
        updated_at = now()
    where id = v_document.id;

    insert into public.audit_events (actor_user_id, organisation_id, action, entity_type, entity_id, details)
    values (auth.uid(), v_document.organisation_id,
            case when v_first then 'document.uploaded' else 'document.replaced' end,
            'document', v_document.id,
            jsonb_strip_nulls(jsonb_build_object(
                'type', v_document.type_code,
                'version', v_number,
                'file_name', case when v_document.sensitive then null else v_version.file_name end,
                'size_bytes', v_object.size,
                'sensitive', v_document.sensitive,
                'issue_date', v_version.issue_date,
                'expiry_date', v_version.expiry_date))
            || case when v_first then '{}'::jsonb
                    else private.diff(
                        jsonb_build_object('issue_date', v_document.issue_date, 'expiry_date', v_document.expiry_date),
                        jsonb_build_object('issue_date', v_version.issue_date, 'expiry_date', v_version.expiry_date))
               end);

    return v_document.id;
end;
$$;

-- ---------------------------------------------------------------------------
-- 8. Correct details, archive, download
-- ---------------------------------------------------------------------------

/** Corrects a document's title, dates or restriction without a new file. */
create function public.update_document_details(
    p_document_id uuid,
    p_title text,
    p_issue_date date,
    p_expiry_date date,
    p_sensitive boolean
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_document public.documents;
    v_type public.document_types;
    v_title text := btrim(coalesce(p_title, ''));
    v_sensitive boolean;
    v_changes jsonb;
begin
    select * into v_document from public.documents where id = p_document_id for update;
    if v_document.id is null or v_document.status = 'pending'
       or not private.can_on_document_owner('documents.manage', v_document.owner_type,
                  coalesce(v_document.school_id, v_document.member_id, v_document.leader_user_id))
       or not private.can_open_document(v_document) then
        raise exception 'You are not allowed to change this document.' using errcode = '42501';
    end if;
    if v_document.status <> 'active' then
        raise exception 'Only a current document can be changed.' using errcode = '22023';
    end if;
    select * into v_type from public.document_types where code = v_document.type_code;
    if v_title = '' or char_length(v_title) > 120 then
        raise exception 'Enter a title of up to 120 characters.' using errcode = '22023';
    end if;
    if v_type.expiry_required and p_expiry_date is null then
        raise exception 'Enter the expiry date for this document.' using errcode = '22023';
    end if;
    if p_expiry_date is not null and p_issue_date is not null and p_expiry_date < p_issue_date then
        raise exception 'The expiry date cannot be before the issue date.' using errcode = '22023';
    end if;
    if p_issue_date is not null and p_issue_date > (now() at time zone 'Asia/Kolkata')::date then
        raise exception 'The issue date cannot be in the future.' using errcode = '22023';
    end if;
    v_sensitive := v_type.sensitive or coalesce(p_sensitive, v_document.sensitive);

    v_changes := private.diff(
        jsonb_build_object('title', v_document.title, 'issue_date', v_document.issue_date,
                           'expiry_date', v_document.expiry_date, 'sensitive', v_document.sensitive),
        jsonb_build_object('title', v_title, 'issue_date', p_issue_date,
                           'expiry_date', p_expiry_date, 'sensitive', v_sensitive));
    if v_changes -> 'new' = '{}'::jsonb then
        return;
    end if;

    update public.documents
    set title = v_title, issue_date = p_issue_date, expiry_date = p_expiry_date, sensitive = v_sensitive,
        expiry_alert_stage = case when expiry_date is not distinct from p_expiry_date then expiry_alert_stage end,
        updated_at = now()
    where id = v_document.id;

    perform private.audit(v_document.organisation_id, 'document.updated', 'document', v_document.id, v_changes);
end;
$$;

/** Archives a document (hidden from current lists, kept with all versions). */
create function public.archive_document(p_document_id uuid, p_reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_document public.documents;
    v_reason text := btrim(coalesce(p_reason, ''));
begin
    select * into v_document from public.documents where id = p_document_id for update;
    if v_document.id is null or v_document.status = 'pending'
       or not private.can_on_document_owner('documents.manage', v_document.owner_type,
                  coalesce(v_document.school_id, v_document.member_id, v_document.leader_user_id)) then
        raise exception 'You are not allowed to archive this document.' using errcode = '42501';
    end if;
    if v_document.status <> 'active' then
        raise exception 'This document is already archived.' using errcode = '22023';
    end if;
    if char_length(v_reason) not between 3 and 300 then
        raise exception 'Give a reason (3 to 300 characters).' using errcode = '22023';
    end if;

    update public.documents
    set status = 'archived', archived_at = now(), archived_by = auth.uid(), archive_reason = v_reason, updated_at = now()
    where id = v_document.id;

    perform private.audit(v_document.organisation_id, 'document.archived', 'document', v_document.id,
                          jsonb_build_object('reason', v_reason));
end;
$$;

/**
 * For the document-file Edge Function: checks the caller may open the
 * document, records the download, and returns where the file is and its name.
 * A version can be named to fetch an older file.
 */
create function public.authorise_document_download(p_document_id uuid, p_version_id uuid default null)
returns table (storage_path text, file_name text)
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_document public.documents;
    v_version public.document_versions;
begin
    select * into v_document from public.documents where id = p_document_id;
    if v_document.id is null or v_document.status = 'pending' or not private.can_open_document(v_document) then
        raise exception 'You are not allowed to open this document.' using errcode = '42501';
    end if;
    select * into v_version from public.document_versions
    where id = coalesce(p_version_id, v_document.current_version_id)
      and document_id = v_document.id and status = 'ready';
    if v_version.id is null then
        raise exception 'File not found.' using errcode = '22023';
    end if;

    perform private.audit(v_document.organisation_id, 'document.downloaded', 'document', v_document.id,
                          jsonb_build_object('version', v_version.version_no));

    return query select v_version.storage_path, v_version.file_name;
end;
$$;

-- ---------------------------------------------------------------------------
-- 9. Expiry alerts (daily, 08:00 IST)
-- ---------------------------------------------------------------------------

/**
 * Notifies those who manage documents about documents expiring within 30
 * days and those that have expired: one summary per person per run, each
 * document alerted once per stage. Returns how many documents were alerted.
 */
create function private.send_document_expiry_alerts(
    p_today date default (now() at time zone 'Asia/Kolkata')::date
)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_count integer;
begin
    with due as (
        select d.id, d.organisation_id, d.owner_type, d.school_id, d.member_id, d.leader_user_id,
               case when d.expiry_date < p_today then 'expired' else 'due' end as stage
        from public.documents as d
        where d.status = 'active'
          and d.expiry_date is not null
          and d.expiry_date <= p_today + 30
          and d.expiry_alert_stage is distinct from
              (case when d.expiry_date < p_today then 'expired' else 'due' end)
    ),
    recipients as (
        select due.id, due.organisation_id, due.stage, r.recipient
        from due
        join public.schools as s on s.id = due.school_id
        cross join lateral private.users_with_permission_over(
            'documents.manage', due.organisation_id, s.district_id, s.id, null) as r (recipient)
        union
        select due.id, due.organisation_id, due.stage, r.recipient
        from due
        join public.members as m on m.id = due.member_id
        cross join lateral private.users_with_permission_over(
            'documents.manage', due.organisation_id, m.district_id, m.school_id, m.unit_id) as r (recipient)
        union
        select due.id, due.organisation_id, due.stage, due.leader_user_id
        from due
        where due.owner_type = 'leader'
        union
        select due.id, due.organisation_id, due.stage, r.recipient
        from due
        join public.user_assignments as a on a.user_id = due.leader_user_id
        cross join lateral private.users_with_permission_over(
            'documents.manage', a.organisation_id, a.district_id, a.school_id, a.unit_id) as r (recipient)
    ),
    counts as (
        select organisation_id, recipient,
               count(distinct id) filter (where stage = 'due') as due_count,
               count(distinct id) filter (where stage = 'expired') as expired_count
        from recipients
        group by organisation_id, recipient
    ),
    notified as (
        insert into public.notifications (organisation_id, user_id, kind, title, body, link)
        select organisation_id, recipient, 'document_expiry',
               case when expired_count > 0 then 'Documents have expired' else 'Documents expiring soon' end,
               concat_ws(' ',
                   case when due_count > 0 then due_count::text
                        || case when due_count = 1 then ' document expires' else ' documents expire' end
                        || ' within 30 days.' end,
                   case when expired_count > 0 then expired_count::text
                        || case when expired_count = 1 then ' document has expired.' else ' documents have expired.' end
                   end,
                   'Upload a renewed copy to replace each one.'),
               '/documents?tab=expiring'
        from counts
        returning 1
    ),
    marked as (
        update public.documents as d
        set expiry_alert_stage = due.stage
        from due
        where d.id = due.id
        returning 1
    )
    select count(*) into v_count from marked;
    return v_count;
end;
$$;

revoke all on function private.send_document_expiry_alerts(date) from public, anon, authenticated;

create extension if not exists pg_cron;

select cron.schedule('document-expiry-alerts', '30 2 * * *', $$select private.send_document_expiry_alerts()$$);

-- ---------------------------------------------------------------------------
-- 10. Grants and audit log names
-- ---------------------------------------------------------------------------

revoke all on function public.list_documents(text, uuid, text),
    public.list_document_versions(uuid),
    public.document_leader_options(),
    public.begin_document_upload(uuid, text, uuid, text, text, date, date, boolean, text, text, integer),
    public.document_upload_path(uuid),
    public.finish_document_upload(uuid),
    public.update_document_details(uuid, text, date, date, boolean),
    public.archive_document(uuid, text),
    public.authorise_document_download(uuid, uuid)
    from public, anon;
grant execute on function public.list_documents(text, uuid, text),
    public.list_document_versions(uuid),
    public.document_leader_options(),
    public.begin_document_upload(uuid, text, uuid, text, text, date, date, boolean, text, text, integer),
    public.document_upload_path(uuid),
    public.finish_document_upload(uuid),
    public.update_document_details(uuid, text, date, date, boolean),
    public.archive_document(uuid, text),
    public.authorise_document_download(uuid, uuid)
    to authenticated;

-- Audit log: name documents (unchanged otherwise).
create or replace function private.audit_entity_label(p_entity_type text, p_entity_id uuid, p_details jsonb)
returns text
language sql
stable
security definer
set search_path = ''
as $$
    select case p_entity_type
        when 'member' then
            (select m.full_name || ' (' || m.member_code || ')' from public.members as m where m.id = p_entity_id)
        when 'school' then (select s.name from public.schools as s where s.id = p_entity_id)
        when 'district' then (select d.name from public.districts as d where d.id = p_entity_id)
        when 'unit' then (select u.name from public.units as u where u.id = p_entity_id)
        when 'organisation' then (select o.name from public.organisations as o where o.id = p_entity_id)
        when 'attendance_session' then
            (select u.name || ', ' || to_char(s.session_date, 'FMDD Mon YYYY')
             from public.attendance_sessions as s join public.units as u on u.id = s.unit_id
             where s.id = p_entity_id)
        when 'attendance_record' then
            (select m.full_name || ', ' || to_char(s.session_date, 'FMDD Mon YYYY')
             from public.attendance_records as r
             join public.attendance_sessions as s on s.id = r.session_id
             join public.members as m on m.id = r.member_id
             where r.id = p_entity_id)
        when 'member_requirement_progress' then
            (select m.full_name || ': ' || q.title
             from public.member_requirement_progress as p
             join public.members as m on m.id = p.member_id
             join public.training_requirements as q on q.id = p.requirement_id
             where p.id = p_entity_id)
        when 'member_badge' then
            (select m.full_name || ': ' || b.name || ' badge'
             from public.member_badges as mb
             join public.members as m on m.id = mb.member_id
             join public.badges as b on b.id = mb.badge_id
             where mb.id = p_entity_id)
        when 'training_level' then (select l.name from public.training_levels as l where l.id = p_entity_id)
        when 'training_requirement' then (select q.title from public.training_requirements as q where q.id = p_entity_id)
        when 'badge' then (select b.name || ' badge' from public.badges as b where b.id = p_entity_id)
        when 'certificate' then
            (select coalesce(c.certificate_number, 'Unissued') || ': ' || m.full_name || ', ' || l.name
             from public.certificates as c
             join public.members as m on m.id = c.member_id
             join public.training_levels as l on l.id = c.level_id
             where c.id = p_entity_id)
        when 'certificate_template' then
            (select l.name || ' template'
             from public.certificate_templates as t join public.training_levels as l on l.id = t.level_id
             where t.id = p_entity_id)
        when 'auth_user' then (select p.display_name from public.profiles as p where p.id = p_entity_id)
        when 'document' then private.document_label(p_entity_id)
        when 'user_assignment' then
            (select p.display_name || ' as ' || coalesce(r.name, p_details ->> 'role_code')
             from public.profiles as p
             left join public.roles as r on r.code = p_details ->> 'role_code'
             where p.id = (p_details ->> 'user_id')::uuid)
    end;
$$;
