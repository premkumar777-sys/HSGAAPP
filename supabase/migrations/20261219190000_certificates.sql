-- Certification workflow (PRD §14).
--
--   Level complete → unit leader recommends → district verifies
--   → state approves (where the template requires it) → certificate issued
--   with a unique number and a QR token → stored in the member record.
--
-- Issuing freezes what is printed (names, level, dates, wording) so later
-- edits to the member or the template never change an issued certificate.
-- Corrections are made by reissuing: the original is revoked, never edited.
-- The public verification page reads only through verify_certificate(), by
-- an unguessable token, and returns no confidential data.

-- ---------------------------------------------------------------------------
-- 1. Permissions
-- ---------------------------------------------------------------------------

insert into public.permissions (code, description) values
    ('certificates.read', 'View certificates of members in scope'),
    ('certificates.recommend', 'Recommend members who completed a level for a certificate'),
    ('certificates.verify', 'Verify certificate recommendations (not your own)'),
    ('certificates.approve', 'Approve and issue certificates; revoke and reissue them'),
    ('certificates.configure', 'Manage certificate templates');

insert into public.role_permissions (role_id, permission_id)
select role.id, permission.id
from public.roles as role
join public.permissions as permission on (
       (role.code = 'super_admin')
    or (role.code = 'state_official' and permission.code in ('certificates.read', 'certificates.approve'))
    or (role.code = 'district_official' and permission.code in ('certificates.read', 'certificates.verify'))
    or (role.code in ('school_coordinator', 'scout_master', 'guide_captain')
        and permission.code in ('certificates.read', 'certificates.recommend'))
)
where permission.code like 'certificates.%'
on conflict do nothing;

-- ---------------------------------------------------------------------------
-- 2. Templates: one per syllabus level
-- ---------------------------------------------------------------------------

create table public.certificate_templates (
    id uuid primary key default gen_random_uuid(),
    organisation_id uuid not null references public.organisations (id) on delete restrict,
    level_id uuid not null unique references public.training_levels (id) on delete restrict,
    title text not null,
    -- Placeholders: {member_name} {member_code} {level_name} {unit_name}
    -- {school_name} {district_name} {completion_date} {issued_on}
    body text not null,
    signatory_name text,
    signatory_designation text,
    requires_approval boolean not null default true,
    active boolean not null default true,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),
    updated_by uuid references auth.users (id) on delete set null,
    constraint certificate_templates_title_length check (char_length(title) between 3 and 120),
    constraint certificate_templates_body_length check (char_length(body) between 10 and 1000),
    constraint certificate_templates_signatory_length check (
        (signatory_name is null or char_length(signatory_name) <= 100)
        and (signatory_designation is null or char_length(signatory_designation) <= 100))
);

create function private.default_certificate_template()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
    insert into public.certificate_templates (organisation_id, level_id, title, body)
    values (
        new.organisation_id, new.id, new.name || ' Certificate',
        'This is to certify that {member_name} ({member_code}) of {unit_name}, {school_name}, '
        || 'has completed the requirements of {level_name} on {completion_date}.')
    on conflict (level_id) do nothing;
    return new;
end;
$$;

revoke all on function private.default_certificate_template() from public, anon, authenticated;

create trigger training_levels_certificate_template
after insert on public.training_levels
for each row execute function private.default_certificate_template();

insert into public.certificate_templates (organisation_id, level_id, title, body)
select organisation_id, id, name || ' Certificate',
       'This is to certify that {member_name} ({member_code}) of {unit_name}, {school_name}, '
       || 'has completed the requirements of {level_name} on {completion_date}.'
from public.training_levels
on conflict (level_id) do nothing;

-- ---------------------------------------------------------------------------
-- 3. Certificates
-- ---------------------------------------------------------------------------

create sequence private.certificate_number_seq;

create table public.certificates (
    id uuid primary key default gen_random_uuid(),
    organisation_id uuid not null references public.organisations (id) on delete restrict,
    member_id uuid not null references public.members (id) on delete restrict,
    level_id uuid not null references public.training_levels (id) on delete restrict,
    status text not null,
    -- Latest completion date of the level's mandatory requirements.
    completion_date date not null,
    recommended_by uuid references auth.users (id) on delete set null,
    recommended_by_name text,
    recommended_at timestamptz not null default now(),
    recommendation_note text,
    verified_by uuid references auth.users (id) on delete set null,
    verified_by_name text,
    verified_at timestamptz,
    approved_by uuid references auth.users (id) on delete set null,
    approved_by_name text,
    approved_at timestamptz,
    decision_note text,
    certificate_number text unique,
    -- Random, unguessable; the QR code holds only this.
    verification_token text unique,
    issued_on date,
    -- Exactly what is printed, frozen at issue.
    snapshot jsonb,
    revoked_by uuid references auth.users (id) on delete set null,
    revoked_by_name text,
    revoked_at timestamptz,
    revocation_reason text,
    -- Set on a reissued certificate: the one it replaces.
    replaces_id uuid references public.certificates (id) on delete restrict,
    updated_at timestamptz not null default now(),
    updated_by uuid references auth.users (id) on delete set null,
    constraint certificates_status_valid check (status in ('recommended', 'verified', 'issued', 'rework', 'revoked')),
    constraint certificates_issued_complete check (
        (status in ('issued', 'revoked')) = (certificate_number is not null)
        and (certificate_number is null) = (verification_token is null)
        and (certificate_number is null) = (issued_on is null)
        and (certificate_number is null) = (snapshot is null)),
    constraint certificates_revoked_complete check ((status = 'revoked') = (revoked_at is not null)),
    constraint certificates_note_length check (
        (recommendation_note is null or char_length(recommendation_note) <= 500)
        and (decision_note is null or char_length(decision_note) <= 500)
        and (revocation_reason is null or char_length(revocation_reason) between 5 and 500))
);

-- One live certificate (or recommendation) per member and level.
create unique index certificates_one_live on public.certificates (member_id, level_id) where status <> 'revoked';
create index certificates_member_idx on public.certificates (member_id);
create index certificates_pending_idx on public.certificates (status) where status in ('recommended', 'verified');

alter table public.certificate_templates enable row level security;
alter table public.certificates enable row level security;
revoke all on public.certificate_templates, public.certificates from public, anon, authenticated;
grant select on public.certificate_templates, public.certificates to authenticated;

create policy certificate_templates_select_in_organisation
    on public.certificate_templates for select to authenticated
    using (private.in_organisation(organisation_id));
create policy certificates_select_own_or_scope
    on public.certificates for select to authenticated
    using (private.can_see_member(member_id, 'certificates.read'));

-- ---------------------------------------------------------------------------
-- 4. Eligibility
-- ---------------------------------------------------------------------------

/**
 * Whether the member has completed the level: every active mandatory
 * requirement verified, or approved where approval is needed (PRD §26).
 * Returns the latest completion date, or null when not eligible.
 */
create function private.level_completion_date(p_member_id uuid, p_level_id uuid)
returns date
language sql
stable
security definer
set search_path = ''
as $$
    select case
        when count(*) > 0
         -- A requirement with no progress row counts as not done (bool_and skips nulls).
         and bool_and(coalesce(p.status = 'approved' or (p.status = 'verified' and not r.requires_approval), false))
        then max(p.completed_on)
    end
    from public.training_requirements as r
    left join public.member_requirement_progress as p
           on p.requirement_id = r.id and p.member_id = p_member_id
    where r.level_id = p_level_id and r.active and r.mandatory;
$$;

revoke all on function private.level_completion_date(uuid, uuid) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 5. Workflow
-- ---------------------------------------------------------------------------

/** Recommend a member for a level's certificate; or re-recommend one sent back. Returns its id. */
create function public.recommend_certificate(p_member_id uuid, p_level_id uuid, p_note text default null)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_member public.members := private.member_for_training(p_member_id, 'certificates.recommend');
    v_level public.training_levels%rowtype;
    v_template public.certificate_templates%rowtype;
    v_existing public.certificates%rowtype;
    v_completed date;
    v_note text := private.clean(p_note);
    v_id uuid;
begin
    if v_member.status <> 'active' then
        raise exception 'Only active members can be recommended' using errcode = '22023';
    end if;
    select * into v_level from public.training_levels where id = p_level_id;
    if v_level.id is null or v_level.organisation_id <> v_member.organisation_id or not v_level.active then
        raise exception 'Level not found' using errcode = '22023';
    end if;
    select * into v_template from public.certificate_templates where level_id = p_level_id;
    if v_template.id is null or not v_template.active then
        raise exception 'There is no certificate for this level' using errcode = '22023';
    end if;
    v_completed := private.level_completion_date(p_member_id, p_level_id);
    if v_completed is null then
        raise exception 'The member has not completed every mandatory requirement of this level yet'
            using errcode = '22023';
    end if;

    select * into v_existing from public.certificates
    where member_id = p_member_id and level_id = p_level_id and status <> 'revoked'
    for update;
    if v_existing.id is not null and v_existing.status <> 'rework' then
        raise exception 'This member already has a certificate or recommendation for this level'
            using errcode = '22023';
    end if;

    if v_existing.id is null then
        insert into public.certificates (
            organisation_id, member_id, level_id, status, completion_date,
            recommended_by, recommended_by_name, recommendation_note, updated_by)
        values (
            v_member.organisation_id, p_member_id, p_level_id, 'recommended', v_completed,
            auth.uid(), private.actor_name(), v_note, auth.uid())
        returning id into v_id;
    else
        update public.certificates set
            status = 'recommended', completion_date = v_completed,
            recommended_by = auth.uid(), recommended_by_name = private.actor_name(), recommended_at = now(),
            recommendation_note = v_note, decision_note = null,
            verified_by = null, verified_by_name = null, verified_at = null,
            updated_at = now(), updated_by = auth.uid()
        where id = v_existing.id
        returning id into v_id;
    end if;

    perform private.audit(v_member.organisation_id, 'certificate.recommended', 'certificate', v_id,
        jsonb_build_object('member_id', p_member_id, 'level_id', p_level_id,
                           'completion_date', v_completed, 'note', v_note));
    return v_id;
end;
$$;

/** Number, token, issue date and frozen printed details for a certificate being issued. */
create function private.issue_certificate(p_certificate_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_cert public.certificates%rowtype;
    v_member public.members%rowtype;
    v_template public.certificate_templates%rowtype;
    v_issued_on date := private.training_today();
    v_number text;
    v_values jsonb;
    v_body text;
    v_key text;
begin
    select * into v_cert from public.certificates where id = p_certificate_id;
    select * into v_member from public.members where id = v_cert.member_id;
    select * into v_template from public.certificate_templates where level_id = v_cert.level_id;

    v_number := 'HSGA-TG-C-' || to_char(v_issued_on, 'YYYY') || '-'
                || lpad(nextval('private.certificate_number_seq')::text, 6, '0');
    select jsonb_build_object(
               'member_name', v_member.full_name,
               'member_code', v_member.member_code,
               'level_name', l.name,
               'unit_name', u.name,
               'school_name', s.name,
               'district_name', d.name,
               'completion_date', to_char(v_cert.completion_date, 'FMDD FMMonth YYYY'),
               'issued_on', to_char(v_issued_on, 'FMDD FMMonth YYYY'))
    into v_values
    from public.training_levels as l, public.units as u, public.schools as s, public.districts as d
    where l.id = v_cert.level_id and u.id = v_member.unit_id and s.id = v_member.school_id
      and d.id = v_member.district_id;

    v_body := v_template.body;
    for v_key in select jsonb_object_keys(v_values) loop
        v_body := replace(v_body, '{' || v_key || '}', coalesce(v_values ->> v_key, ''));
    end loop;

    update public.certificates set
        status = 'issued',
        certificate_number = v_number,
        verification_token = translate(encode(extensions.gen_random_bytes(18), 'base64'), '+/', '-_'),
        issued_on = v_issued_on,
        snapshot = v_values || jsonb_build_object(
            'certificate_number', v_number,
            'title', v_template.title,
            'body', v_body,
            'signatory_name', v_template.signatory_name,
            'signatory_designation', v_template.signatory_designation,
            'organisation_name', (select name from public.organisations where id = v_cert.organisation_id))
    where id = p_certificate_id;
end;
$$;

revoke all on function private.issue_certificate(uuid) from public, anon, authenticated;

/**
 * Verify, approve (which issues it) or send back a recommendation.
 * p_decision: 'verified', 'issued' or 'rework'. Returns the new status.
 */
create function public.decide_certificate(p_certificate_id uuid, p_decision text, p_note text default null)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_cert public.certificates%rowtype;
    v_member public.members%rowtype;
    v_template public.certificate_templates%rowtype;
    v_note text := private.clean(p_note);
    v_step text;
    v_accept text;
begin
    select * into v_cert from public.certificates where id = p_certificate_id for update;
    if v_cert.id is null then
        raise exception 'Not found' using errcode = '42501';
    end if;
    select * into v_member from public.members where id = v_cert.member_id;
    select * into v_template from public.certificate_templates where level_id = v_cert.level_id;

    v_step := case v_cert.status when 'recommended' then 'verify' when 'verified' then 'approve' end;
    if v_step is null then
        raise exception 'There is nothing waiting for a decision' using errcode = '22023';
    end if;
    if not private.has_permission_over('certificates.' || v_step, v_member.organisation_id, v_member.district_id,
                                       v_member.school_id, v_member.unit_id) then
        raise exception 'Not allowed to % this', v_step using errcode = '42501';
    end if;
    if auth.uid() = v_cert.recommended_by or (v_step = 'approve' and auth.uid() = v_cert.verified_by) then
        raise exception 'Someone else must %: you were involved earlier', v_step using errcode = '42501';
    end if;
    v_accept := case when v_step = 'verify' and v_template.requires_approval then 'verified' else 'issued' end;
    if p_decision is null or p_decision not in ('rework', v_accept) then
        raise exception 'Choose % or rework', v_accept using errcode = '22023';
    end if;
    if p_decision = 'rework' and (v_note is null or char_length(v_note) < 5) then
        raise exception 'Say what needs to be done (at least 5 characters)' using errcode = '22023';
    end if;
    -- Records could have changed since the recommendation.
    if p_decision <> 'rework' and private.level_completion_date(v_member.id, v_cert.level_id) is null then
        raise exception 'The member''s records no longer show this level as complete; send it back'
            using errcode = '22023';
    end if;

    update public.certificates set
        status = case when p_decision = 'issued' then status else p_decision end,
        verified_by = case when v_step = 'verify' and p_decision <> 'rework' then auth.uid()
                           when p_decision = 'rework' then null else verified_by end,
        verified_by_name = case when v_step = 'verify' and p_decision <> 'rework' then private.actor_name()
                                when p_decision = 'rework' then null else verified_by_name end,
        verified_at = case when v_step = 'verify' and p_decision <> 'rework' then now()
                           when p_decision = 'rework' then null else verified_at end,
        approved_by = case when p_decision = 'issued' then auth.uid() end,
        approved_by_name = case when p_decision = 'issued' then private.actor_name() end,
        approved_at = case when p_decision = 'issued' then now() end,
        decision_note = v_note,
        updated_at = now(), updated_by = auth.uid()
    where id = v_cert.id;

    if p_decision = 'issued' then
        perform private.issue_certificate(v_cert.id);
    end if;

    perform private.audit(v_member.organisation_id,
        case p_decision when 'rework' then 'certificate.rework' when 'verified' then 'certificate.verified'
                        else 'certificate.issued' end,
        'certificate', v_cert.id,
        jsonb_build_object('member_id', v_member.id, 'level_id', v_cert.level_id, 'step', v_step, 'note', v_note,
                           'certificate_number',
                           (select certificate_number from public.certificates where id = v_cert.id)));
    return p_decision;
end;
$$;

/** Revoke an issued certificate. The record is kept; verification then shows it as revoked. */
create function public.revoke_certificate(p_certificate_id uuid, p_reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_cert public.certificates%rowtype;
    v_member public.members%rowtype;
    v_reason text := private.clean(p_reason);
begin
    select * into v_cert from public.certificates where id = p_certificate_id for update;
    if v_cert.id is null then
        raise exception 'Not found' using errcode = '42501';
    end if;
    select * into v_member from public.members where id = v_cert.member_id;
    if not private.has_permission_over('certificates.approve', v_member.organisation_id, v_member.district_id,
                                       v_member.school_id, v_member.unit_id) then
        raise exception 'Not allowed to revoke certificates' using errcode = '42501';
    end if;
    if v_cert.status <> 'issued' then
        raise exception 'Only an issued certificate can be revoked' using errcode = '22023';
    end if;
    if v_reason is null or char_length(v_reason) < 5 then
        raise exception 'Give the reason (at least 5 characters)' using errcode = '22023';
    end if;

    update public.certificates set
        status = 'revoked', revoked_by = auth.uid(), revoked_by_name = private.actor_name(), revoked_at = now(),
        revocation_reason = v_reason, updated_at = now(), updated_by = auth.uid()
    where id = v_cert.id;
    perform private.audit(v_member.organisation_id, 'certificate.revoked', 'certificate', v_cert.id,
        jsonb_build_object('certificate_number', v_cert.certificate_number, 'reason', v_reason));
end;
$$;

/**
 * Correct a certificate: the original is revoked (kept, with the reason) and a
 * new one is issued from the member's current details, with a new number.
 * Returns the new certificate's id.
 */
create function public.reissue_certificate(p_certificate_id uuid, p_reason text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_old public.certificates%rowtype;
    v_reason text := private.clean(p_reason);
    v_id uuid;
begin
    select * into v_old from public.certificates where id = p_certificate_id;
    if v_old.id is null then
        raise exception 'Not found' using errcode = '42501';
    end if;
    if v_old.status <> 'issued' then
        raise exception 'Only an issued certificate can be reissued' using errcode = '22023';
    end if;
    if v_reason is null or char_length(v_reason) < 5 then
        raise exception 'Give the reason for reissuing (at least 5 characters)' using errcode = '22023';
    end if;
    -- Checks permission and reason, and frees the member and level for the new one.
    perform public.revoke_certificate(p_certificate_id, 'Reissued: ' || coalesce(v_reason, ''));

    insert into public.certificates (
        organisation_id, member_id, level_id, status, completion_date,
        recommended_by, recommended_by_name, recommended_at, recommendation_note,
        verified_by, verified_by_name, verified_at,
        approved_by, approved_by_name, approved_at, replaces_id, updated_by)
    values (
        v_old.organisation_id, v_old.member_id, v_old.level_id, 'verified', v_old.completion_date,
        v_old.recommended_by, v_old.recommended_by_name, v_old.recommended_at, v_old.recommendation_note,
        v_old.verified_by, v_old.verified_by_name, v_old.verified_at,
        auth.uid(), private.actor_name(), now(), v_old.id, auth.uid())
    returning id into v_id;
    perform private.issue_certificate(v_id);

    perform private.audit(v_old.organisation_id, 'certificate.reissued', 'certificate', v_id,
        jsonb_build_object('replaces_id', v_old.id, 'replaces_number', v_old.certificate_number,
                           'certificate_number', (select certificate_number from public.certificates where id = v_id),
                           'reason', v_reason));
    return v_id;
end;
$$;

/** Edit a level's certificate template. Keys: title, body, signatory_name, signatory_designation, requires_approval, active. */
create function public.save_certificate_template(p_id uuid, p_details jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_old public.certificate_templates%rowtype;
    v_new jsonb;
begin
    select * into v_old from public.certificate_templates where id = p_id for update;
    if v_old.id is null or not private.has_permission('certificates.configure', v_old.organisation_id) then
        raise exception 'Not allowed to change certificate templates' using errcode = '42501';
    end if;
    v_new := jsonb_build_object(
        'title', private.clean(p_details ->> 'title'),
        'body', private.clean(p_details ->> 'body'),
        'signatory_name', private.clean(p_details ->> 'signatory_name'),
        'signatory_designation', private.clean(p_details ->> 'signatory_designation'),
        'requires_approval', coalesce((p_details ->> 'requires_approval')::boolean, true),
        'active', coalesce((p_details ->> 'active')::boolean, true));
    if v_new ->> 'title' is null or v_new ->> 'body' is null then
        raise exception 'Title and wording are required' using errcode = '22023';
    end if;
    if (v_new ->> 'body') !~ '\{member_name\}' then
        raise exception 'The wording must include {member_name}' using errcode = '22023';
    end if;

    update public.certificate_templates set
        title = v_new ->> 'title', body = v_new ->> 'body',
        signatory_name = v_new ->> 'signatory_name', signatory_designation = v_new ->> 'signatory_designation',
        requires_approval = (v_new ->> 'requires_approval')::boolean, active = (v_new ->> 'active')::boolean,
        updated_at = now(), updated_by = auth.uid()
    where id = p_id;
    perform private.audit(v_old.organisation_id, 'certificate_template.updated', 'certificate_template', p_id,
        private.diff(to_jsonb(v_old), v_new));
end;
$$;

-- ---------------------------------------------------------------------------
-- 6. Work waiting for the caller (runs as the caller: RLS decides the scope)
-- ---------------------------------------------------------------------------

create function public.certificate_queue()
returns table (
    id uuid,
    step text,
    member_id uuid,
    member_code text,
    full_name text,
    unit_id uuid,
    level_name text,
    completion_date date,
    recommended_by_name text,
    recommended_at timestamptz,
    recommendation_note text,
    verified_by_name text,
    requires_approval boolean
)
language sql
stable
security invoker
set search_path = ''
as $$
    select c.id, case c.status when 'recommended' then 'verify' else 'approve' end,
           m.id, m.member_code, m.full_name, m.unit_id, l.name, c.completion_date,
           c.recommended_by_name, c.recommended_at, c.recommendation_note, c.verified_by_name, t.requires_approval
    from public.certificates as c
    join public.members as m on m.id = c.member_id
    join public.training_levels as l on l.id = c.level_id
    join public.certificate_templates as t on t.level_id = c.level_id
    where (c.status = 'recommended'
           and c.recommended_by is distinct from auth.uid()
           and private.has_permission_over('certificates.verify', m.organisation_id, m.district_id, m.school_id, m.unit_id))
       or (c.status = 'verified'
           and auth.uid() is distinct from c.recommended_by and auth.uid() is distinct from c.verified_by
           and private.has_permission_over('certificates.approve', m.organisation_id, m.district_id, m.school_id, m.unit_id))
    order by c.recommended_at;
$$;

-- ---------------------------------------------------------------------------
-- 7. Public verification (QR code)
-- ---------------------------------------------------------------------------

/**
 * What the public verification page may show, looked up only by the QR
 * token (never by number, which could be guessed). Pending certificates are
 * not found; revoked ones say so without the reason. No member code, school,
 * date of birth or contact details are returned.
 */
create function public.verify_certificate(p_token text)
returns table (
    certificate_number text,
    status text,
    title text,
    member_name text,
    level_name text,
    issued_on date,
    revoked_on date,
    replaced boolean,
    organisation_name text
)
language sql
stable
security definer
set search_path = ''
as $$
    select c.certificate_number, c.status, c.snapshot ->> 'title', c.snapshot ->> 'member_name',
           c.snapshot ->> 'level_name', c.issued_on, (c.revoked_at at time zone 'Asia/Kolkata')::date,
           exists (select 1 from public.certificates as n where n.replaces_id = c.id),
           c.snapshot ->> 'organisation_name'
    from public.certificates as c
    where p_token is not null and char_length(p_token) between 16 and 64
      and c.verification_token = p_token
      and c.status in ('issued', 'revoked');
$$;

-- ---------------------------------------------------------------------------
-- 8. Grants
-- ---------------------------------------------------------------------------

revoke all on function public.recommend_certificate(uuid, uuid, text) from public, anon;
revoke all on function public.decide_certificate(uuid, text, text) from public, anon;
revoke all on function public.revoke_certificate(uuid, text) from public, anon;
revoke all on function public.reissue_certificate(uuid, text) from public, anon;
revoke all on function public.save_certificate_template(uuid, jsonb) from public, anon;
revoke all on function public.certificate_queue() from public, anon;
revoke all on function public.verify_certificate(text) from public;

grant execute on function public.recommend_certificate(uuid, uuid, text) to authenticated;
grant execute on function public.decide_certificate(uuid, text, text) to authenticated;
grant execute on function public.revoke_certificate(uuid, text) to authenticated;
grant execute on function public.reissue_certificate(uuid, text) to authenticated;
grant execute on function public.save_certificate_template(uuid, jsonb) to authenticated;
grant execute on function public.certificate_queue() to authenticated;
grant execute on function public.verify_certificate(text) to anon, authenticated;
