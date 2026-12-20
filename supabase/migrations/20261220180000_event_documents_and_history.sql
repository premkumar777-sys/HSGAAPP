-- Camps and events, second part (PRD §18 "photos/documents", §20 documents
-- against camps and events, §10 and §32 camps in the member's history).
--
-- 1. Documents gain a fourth owner, the event. Photos, venue or permission
--    letters and other files are uploaded against a camp or event through
--    the same audited upload / replace / archive / download flow as every
--    other document.
--    - See them: anyone who can see the event and holds documents.read.
--    - Add, replace, archive: those who run the event (head, staff, or a
--      manager over its area) and hold documents.manage.
--    - Restricted ones: documents.sensitive over the event's area, or event
--      staff who hold documents.sensitive.
--    Event documents take no expiry date (the event's own dates say how long
--    they matter), so expiry alerts and dashboard counts are unchanged.
-- 2. event_detail tells the apps whether the caller may see or add them.
-- 3. member_history lists the camps and events a member was registered for,
--    with the days present.
--
-- The functions below are replaced whole; only the event parts are new.

-- ---------------------------------------------------------------------------
-- 1. Event owners
-- ---------------------------------------------------------------------------

alter table public.documents add column event_id uuid references public.events (id) on delete restrict;

alter table public.documents drop constraint documents_owner_valid;
alter table public.documents add constraint documents_owner_valid check (
    (owner_type = 'school' and school_id is not null
        and member_id is null and leader_user_id is null and event_id is null)
    or (owner_type = 'member' and member_id is not null
        and school_id is null and leader_user_id is null and event_id is null)
    or (owner_type = 'leader' and leader_user_id is not null
        and school_id is null and member_id is null and event_id is null)
    or (owner_type = 'event' and event_id is not null
        and school_id is null and member_id is null and leader_user_id is null));

-- Event documents carry no expiry date (see above).
alter table public.documents add constraint documents_event_no_expiry
    check (owner_type <> 'event' or expiry_date is null);

create index documents_event_idx on public.documents (event_id) where event_id is not null;

alter table public.document_types drop constraint document_types_applies_to_valid;
alter table public.document_types add constraint document_types_applies_to_valid
    check (applies_to in ('school', 'member', 'leader', 'event'));

insert into public.document_types (code, name, applies_to, sensitive, expiry_required, sort_order) values
    ('event_photo', 'Photo', 'event', false, false, 10),
    ('event_permission', 'Venue or permission letter', 'event', false, false, 20),
    ('event_other', 'Other event document', 'event', false, false, 90);

/** The school, member, leader or event a document belongs to. */
create function private.document_owner_id(p_document public.documents)
returns uuid
language sql
immutable
set search_path = ''
as $$
    select coalesce(p_document.school_id, p_document.member_id, p_document.leader_user_id, p_document.event_id);
$$;

revoke all on function private.document_owner_id(public.documents) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 2. Who may do what (event branch added)
-- ---------------------------------------------------------------------------

/** Whether the caller holds the permission over a school, member, leader or event. Leaders may read and manage their own documents. */
create or replace function private.can_on_document_owner(p_permission text, p_owner_type text, p_owner_id uuid)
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
    elsif p_owner_type = 'event' then
        return coalesce((
            select case p_permission
                       when 'documents.read' then
                           private.can_see_event(e) and private.has_any_permission('documents.read')
                       when 'documents.manage' then
                           private.can_run_event(e) and private.has_any_permission('documents.manage')
                       when 'documents.sensitive' then
                           private.event_covers('documents.sensitive', e)
                           or (private.is_event_staff(e) and private.has_any_permission('documents.sensitive'))
                       else false
                   end
            from public.events as e
            where e.id = p_owner_id), false);
    end if;
    return false;
end;
$$;

/** Whether the caller may open a document's files (restricted ones need documents.sensitive). */
create or replace function private.can_open_document(p_document public.documents)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
    select private.can_on_document_owner('documents.read', p_document.owner_type,
               private.document_owner_id(p_document))
       and (not p_document.sensitive
            or private.can_on_document_owner('documents.sensitive', p_document.owner_type,
                   private.document_owner_id(p_document)));
$$;

create or replace function private.document_label(p_document_id uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
    select t.name || ': ' || coalesce(s.name, m.full_name || ' (' || m.member_code || ')', p.display_name,
                                      e.title || ' (' || e.event_code || ')', 'unknown')
    from public.documents as d
    join public.document_types as t on t.code = d.type_code
    left join public.schools as s on s.id = d.school_id
    left join public.members as m on m.id = d.member_id
    left join public.profiles as p on p.id = d.leader_user_id
    left join public.events as e on e.id = d.event_id
    where d.id = p_document_id;
$$;

-- ---------------------------------------------------------------------------
-- 3. Listing (event owners added)
-- ---------------------------------------------------------------------------

/**
 * Documents the caller may see: those of one school, member, leader or
 * event, or (no owner) all in the caller's area. p_view: 'active',
 * 'archived' or 'expiring' (active, expiring within 30 days or expired).
 * Restricted documents the caller may not open are listed without title or
 * file name.
 */
create or replace function public.list_documents(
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
       or (p_owner_type is not null and p_owner_type not in ('school', 'member', 'leader', 'event')) then
        raise exception 'Choose a school, member, leader or event.' using errcode = '22023';
    end if;
    if p_owner_type is not null and not private.can_on_document_owner('documents.read', p_owner_type, p_owner_id) then
        raise exception 'You are not allowed to see these documents.' using errcode = '42501';
    end if;

    return query
    with visible as (
        select d.*, private.can_open_document(d) as may_open,
               private.can_on_document_owner('documents.manage', d.owner_type,
                   private.document_owner_id(d)) as may_manage
        from public.documents as d
        where d.status <> 'pending'
          and (p_owner_type is null
               or (p_owner_type = 'school' and d.school_id = p_owner_id)
               or (p_owner_type = 'member' and d.member_id = p_owner_id)
               or (p_owner_type = 'leader' and d.leader_user_id = p_owner_id)
               or (p_owner_type = 'event' and d.event_id = p_owner_id))
          and case p_view
                  when 'archived' then d.status = 'archived'
                  when 'expiring' then d.status = 'active' and d.expiry_date <= v_today + 30
                  else d.status = 'active'
              end
          and (p_owner_type is not null
               or private.can_on_document_owner('documents.read', d.owner_type, private.document_owner_id(d)))
    )
    select v.id, v.owner_type, coalesce(v.school_id, v.member_id, v.leader_user_id, v.event_id),
           coalesce(s.name, m.full_name, lp.display_name, ev.title),
           case v.owner_type
               when 'school' then sd.name
               when 'member' then m.member_code || ' · ' || mu.name || ', ' || ms.name
               when 'event' then ev.event_code || ' · ' || to_char(ev.starts_on, 'FMDD Mon YYYY')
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
    left join public.events as ev on ev.id = v.event_id
    order by case when p_view = 'expiring' then v.expiry_date end nulls last,
             coalesce(s.name, m.full_name, lp.display_name, ev.title), t.sort_order, cv.completed_at desc;
end;
$$;

-- ---------------------------------------------------------------------------
-- 4. Upload, replace, correct, archive (event owners added)
-- ---------------------------------------------------------------------------

/**
 * Starts an upload: a new document (p_document_id null) or a new version of
 * an active one. Returns the version to upload into; nothing is listed until
 * finish_document_upload succeeds.
 */
create or replace function public.begin_document_upload(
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
    v_owner_type text;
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
                      private.document_owner_id(v_document))
           or (v_document.sensitive and not private.can_open_document(v_document)) then
            raise exception 'You are not allowed to replace this document.' using errcode = '42501';
        end if;
        if v_document.status <> 'active' then
            raise exception 'Only a current document can be replaced.' using errcode = '22023';
        end if;
        select * into v_type from public.document_types where code = v_document.type_code;
        v_owner_type := v_document.owner_type;
        if v_title = '' then
            v_title := v_document.title;
        end if;
    else
        if p_owner_type is null or p_owner_type not in ('school', 'member', 'leader', 'event') then
            raise exception 'Choose a school, member, leader or event.' using errcode = '22023';
        end if;
        if not private.can_on_document_owner('documents.manage', p_owner_type, p_owner_id) then
            raise exception 'You are not allowed to add documents here.' using errcode = '42501';
        end if;
        select * into v_type from public.document_types where code = p_type_code and active;
        if v_type.code is null or v_type.applies_to <> p_owner_type then
            raise exception 'Choose a document type for this record.' using errcode = '22023';
        end if;
        v_owner_type := p_owner_type;
        if v_title = '' then
            v_title := v_type.name;
        end if;
    end if;

    if char_length(v_title) > 120 then
        raise exception 'Keep the title to 120 characters.' using errcode = '22023';
    end if;
    if v_owner_type = 'event' and p_expiry_date is not null then
        raise exception 'Camp and event documents have no expiry date.' using errcode = '22023';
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
            when 'event' then (select organisation_id from public.events where id = p_owner_id)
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
        insert into public.documents (organisation_id, owner_type, school_id, member_id, leader_user_id, event_id,
                                      type_code, title, issue_date, expiry_date, sensitive, created_by)
        values (v_org, p_owner_type,
                case when p_owner_type = 'school' then p_owner_id end,
                case when p_owner_type = 'member' then p_owner_id end,
                case when p_owner_type = 'leader' then p_owner_id end,
                case when p_owner_type = 'event' then p_owner_id end,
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

/** Checks the uploaded file and makes it the document's current version. */
create or replace function public.finish_document_upload(p_version_id uuid)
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
               private.document_owner_id(v_document)) then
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

/** Corrects a document's title, dates or restriction without a new file. */
create or replace function public.update_document_details(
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
                  private.document_owner_id(v_document))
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
    if v_document.owner_type = 'event' and p_expiry_date is not null then
        raise exception 'Camp and event documents have no expiry date.' using errcode = '22023';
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
create or replace function public.archive_document(p_document_id uuid, p_reason text)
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
                  private.document_owner_id(v_document)) then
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

-- ---------------------------------------------------------------------------
-- 5. event_detail: may the caller see or add the event's documents?
-- ---------------------------------------------------------------------------

create or replace function public.event_detail(p_event_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
    v_event public.events := private.load_event(p_event_id);
    v_run boolean := private.can_run_event(v_event);
    v_manage boolean := private.event_covers('events.manage', v_event);
    v_approve boolean := private.can_approve_event(v_event);
    v_today date := private.today_ist();
begin
    return to_jsonb(v_event) - 'reminder_sent_at'
        || jsonb_build_object(
            'district_name', (select d.name from public.districts as d where d.id = v_event.district_id),
            'school_name', (select s.name from public.schools as s where s.id = v_event.school_id),
            'head_name', (select p.display_name from public.profiles as p where p.id = v_event.head_user_id),
            'created_by_name', (select p.display_name from public.profiles as p where p.id = v_event.created_by),
            'decided_by_name', (select p.display_name from public.profiles as p where p.id = v_event.decided_by),
            'registered', (select count(*) from public.event_registrations as r
                           where r.event_id = v_event.id and r.status = 'registered'),
            'registration_open', private.event_registration_open(v_event),
            'today', v_today,
            'geofence_mode', (select p.geofence_mode from private.attendance_policy(v_event.organisation_id) as p),
            'can', jsonb_build_object(
                'edit', v_manage and v_event.status in ('draft', 'rejected'),
                'submit', v_manage and v_event.status in ('draft', 'rejected'),
                'decide', v_approve and v_event.status = 'submitted',
                'cancel', (v_manage or v_approve) and v_event.status in ('draft', 'submitted', 'approved', 'rejected'),
                'manage_staff', v_manage and v_event.status not in ('cancelled', 'completed'),
                'edit_programme', v_run and v_event.status not in ('cancelled', 'completed'),
                'take_roll', v_run and v_event.status = 'approved'
                             and v_today between v_event.starts_on and v_event.ends_on,
                'report', v_run and v_event.status = 'approved' and v_today >= v_event.starts_on,
                'register', private.event_registration_open(v_event) and exists (
                    select 1 from public.user_assignments as a
                    join public.role_permissions as rp on rp.role_id = a.role_id
                    join public.permissions as pm on pm.id = rp.permission_id
                    where a.user_id = auth.uid() and pm.code = 'events.register'
                      and a.organisation_id = v_event.organisation_id
                      and (v_event.district_id is null or a.district_id is null or a.district_id = v_event.district_id)
                      and (v_event.school_id is null or a.school_id is null or a.school_id = v_event.school_id)),
                'see_participants', v_run,
                'see_documents', private.can_on_document_owner('documents.read', 'event', v_event.id),
                'add_documents', private.can_on_document_owner('documents.manage', 'event', v_event.id)),
            'staff', (select coalesce(jsonb_agg(jsonb_build_object(
                          'user_id', st.user_id, 'name', coalesce(p.display_name, 'User'), 'duty', st.duty)
                          order by p.display_name), '[]'::jsonb)
                      from public.event_staff as st left join public.profiles as p on p.id = st.user_id
                      where st.event_id = v_event.id),
            'schedule', (select coalesce(jsonb_agg(jsonb_build_object(
                             'id', i.id, 'day', i.day, 'starts_at', i.starts_at, 'ends_at', i.ends_at,
                             'title', i.title, 'details', i.details)
                             order by i.day, i.starts_at nulls first, i.title), '[]'::jsonb)
                         from public.event_schedule_items as i where i.event_id = v_event.id),
            'days', case when v_run then (
                select coalesce(jsonb_agg(jsonb_build_object(
                           'date', day::date,
                           'present', (select count(*) from public.event_attendance as a
                                       where a.event_id = v_event.id and a.attendance_date = day::date
                                         and a.status = 'present'),
                           'absent', (select count(*) from public.event_attendance as a
                                      where a.event_id = v_event.id and a.attendance_date = day::date
                                        and a.status = 'absent'),
                           'flagged', (select count(*) from public.event_roll_calls as c
                                       where c.event_id = v_event.id and c.roll_date = day::date
                                         and not c.blocked
                                         and (c.geofence_result in ('outside', 'no_location')
                                              or c.location_mocked is true)))
                           order by day), '[]'::jsonb)
                from generate_series(v_event.starts_on, least(v_event.ends_on, v_today), interval '1 day') as day)
            else '[]'::jsonb end
        );
end;
$$;

-- ---------------------------------------------------------------------------
-- 6. Member history: camps and events
-- ---------------------------------------------------------------------------

/**
 * The member's timeline, newest first. Needs members.read over the member
 * (or being the member); attendance, training, camps and events,
 * certificates and documents appear only with the permission their own
 * pages need.
 */
create or replace function public.member_history(p_member_id uuid)
returns table (occurred_on date, kind text, title text, detail text)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
    v_member public.members;
begin
    select * into v_member from public.members where id = p_member_id;
    if not found or not private.can_see_member(p_member_id, 'members.read') then
        raise exception 'Not allowed' using errcode = '42501';
    end if;

    return query
    with entries as (
        -- Membership
        select v_member.joined_on as occurred_on, 'membership'::text as kind,
               'Joined HSGA'::text as title,
               concat_ws(' · ', v_member.member_code,
                   private.unit_place(coalesce(
                       (select (e.details -> 'old' ->> 'unit_id')::uuid
                        from public.audit_events as e
                        where e.entity_type = 'member' and e.entity_id = p_member_id
                          and e.action = 'member.transferred'
                        order by e.occurred_at limit 1),
                       v_member.unit_id))) as detail
        where v_member.joined_on is not null

        union all
        select (e.occurred_at at time zone 'Asia/Kolkata')::date, 'membership',
               'Transferred',
               concat_ws(' → ',
                   coalesce(private.unit_place((e.details -> 'old' ->> 'unit_id')::uuid), 'a unit since removed'),
                   coalesce(private.unit_place((e.details -> 'new' ->> 'unit_id')::uuid), 'a unit since removed'))
        from public.audit_events as e
        where e.entity_type = 'member' and e.entity_id = p_member_id and e.action = 'member.transferred'

        union all
        select (e.occurred_at at time zone 'Asia/Kolkata')::date, 'membership',
               case when e.details -> 'new' ->> 'status' = 'inactive' then 'Marked inactive' else 'Marked active again' end,
               null
        from public.audit_events as e
        where e.entity_type = 'member' and e.entity_id = p_member_id
          and e.action in ('member.updated', 'member.transferred')
          and e.details -> 'new' ? 'status'

        -- Attendance, one line per academic year (June to May)
        union all
        select max(s.session_date), 'attendance',
               'Attendance ' || y.year_label,
               count(*) filter (where r.status = 'present') || ' of ' || count(*) || ' meetings present'
               || case when count(*) filter (where r.status = 'leave') > 0
                       then ', ' || count(*) filter (where r.status = 'leave') || ' on leave' else '' end
        from public.attendance_records as r
        join public.attendance_sessions as s on s.id = r.session_id
        cross join lateral (
            select case when extract(month from s.session_date) >= 6
                        then extract(year from s.session_date)::int
                        else extract(year from s.session_date)::int - 1 end as start_year
        ) as sy
        cross join lateral (select sy.start_year || '–' || right((sy.start_year + 1)::text, 2) as year_label) as y
        where r.member_id = p_member_id
          and private.can_see_member(p_member_id, 'attendance.read')
        group by y.year_label

        -- Training, one line per level with approved requirements
        union all
        select max(p.completed_on), 'training',
               l.name,
               count(*) || ' of ' || (select count(*) from public.training_requirements as tr2
                                      where tr2.level_id = l.id and tr2.active)
               || ' requirements approved'
        from public.member_requirement_progress as p
        join public.training_requirements as tr on tr.id = p.requirement_id
        join public.training_levels as l on l.id = tr.level_id
        where p.member_id = p_member_id and p.status = 'approved'
          and private.can_see_member(p_member_id, 'training.read')
        group by l.id, l.name

        union all
        select mb.issued_on, 'badge', 'Badge: ' || b.name, mb.badge_number
        from public.member_badges as mb
        join public.badges as b on b.id = mb.badge_id
        where mb.member_id = p_member_id and mb.status = 'issued'
          and private.can_see_member(p_member_id, 'training.read')

        -- Camps and events the member is registered for (withdrawn ones are left out)
        union all
        select ev.starts_on, 'event',
               case ev.kind
                   when 'camp' then 'Camp'
                   when 'training_camp' then 'Training camp'
                   when 'rally' then 'Rally'
                   when 'jamboree' then 'Jamboree'
                   when 'hike' then 'Hike'
                   when 'competition' then 'Competition'
                   when 'service' then 'Service project'
                   else 'Event'
               end || ': ' || ev.title,
               concat_ws(' · ', ev.event_code,
                   case
                       when ev.status = 'cancelled' then 'Cancelled'
                       when marks.marked > 0 then marks.present || ' of ' || marks.marked || ' days present'
                   end)
        from public.event_registrations as er
        join public.events as ev on ev.id = er.event_id
        cross join lateral (
            select count(*) filter (where a.status = 'present') as present, count(*) as marked
            from public.event_attendance as a
            where a.event_id = ev.id and a.member_id = p_member_id
        ) as marks
        where er.member_id = p_member_id and er.status = 'registered'
          and ev.status in ('approved', 'completed', 'cancelled')
          and private.can_see_member(p_member_id, 'events.read')

        union all
        select c.issued_on, 'certificate', 'Certificate: ' || l.name, c.certificate_number
        from public.certificates as c
        join public.training_levels as l on l.id = c.level_id
        where c.member_id = p_member_id and c.certificate_number is not null
          and private.can_see_member(p_member_id, 'certificates.read')

        union all
        select (c.revoked_at at time zone 'Asia/Kolkata')::date, 'certificate',
               'Certificate revoked: ' || l.name, c.certificate_number
        from public.certificates as c
        join public.training_levels as l on l.id = c.level_id
        where c.member_id = p_member_id and c.status = 'revoked'
          and private.can_see_member(p_member_id, 'certificates.read')

        -- Documents: the type only, never a restricted title
        union all
        select (d.created_at at time zone 'Asia/Kolkata')::date, 'document',
               'Document added: ' || t.name,
               case when d.status = 'archived' then 'Since archived' end
        from public.documents as d
        join public.document_types as t on t.code = d.type_code
        where d.owner_type = 'member' and d.member_id = p_member_id and d.status <> 'pending'
          and private.can_see_member(p_member_id, 'documents.read')
    )
    select en.occurred_on, en.kind, en.title, en.detail
    from entries as en
    where en.occurred_on is not null
    -- On the same day, joining is listed as the oldest entry.
    order by en.occurred_on desc, (en.title = 'Joined HSGA'), en.kind, en.title;
end;
$$;
