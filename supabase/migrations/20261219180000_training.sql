-- Syllabus & progression (PRD §12) and badges & assessments (PRD §13).
--
-- The syllabus is configuration: levels, and requirements stored as
-- structured competencies. HSGA's five levels and the proficiency badges
-- named in the PRD are created for each organisation; the requirements of
-- each level are entered by the Super Admin (HSGA to supply the content).
--
-- Workflow, enforced here:
--   leader records → submitted → verified (district / authorised examiner)
--   → approved (state), only where the requirement or badge needs it.
--   "Rework" sends it back to the leader. Nobody verifies or approves their
--   own submission, and the approver is not the verifier.

-- ---------------------------------------------------------------------------
-- 1. Permissions
-- ---------------------------------------------------------------------------

insert into public.permissions (code, description) values
    ('training.read', 'View the syllabus, members'' progress and badges in scope'),
    ('training.record', 'Record syllabus progress and badge assessments for members'),
    ('training.verify', 'Verify submitted progress and badge assessments (not your own)'),
    ('training.approve', 'Approve verified progress and badges where approval is required'),
    ('training.configure', 'Manage syllabus levels, requirements and the badge list');

insert into public.role_permissions (role_id, permission_id)
select role.id, permission.id
from public.roles as role
join public.permissions as permission on (
       (role.code = 'super_admin')
    or (role.code = 'state_official' and permission.code in ('training.read', 'training.approve'))
    or (role.code = 'district_official' and permission.code in ('training.read', 'training.verify'))
    or (role.code = 'school_coordinator' and permission.code in ('training.read', 'training.record'))
    or (role.code in ('scout_master', 'guide_captain') and permission.code in ('training.read', 'training.record'))
)
where permission.code like 'training.%'
on conflict do nothing;

-- ---------------------------------------------------------------------------
-- 2. Syllabus and badge list (configuration)
-- ---------------------------------------------------------------------------

create table public.training_levels (
    id uuid primary key default gen_random_uuid(),
    organisation_id uuid not null references public.organisations (id) on delete restrict,
    code text not null,
    name text not null,
    sequence integer not null,
    duration_months integer,
    description text,
    active boolean not null default true,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),
    updated_by uuid references auth.users (id) on delete set null,
    constraint training_levels_code_unique unique (organisation_id, code),
    constraint training_levels_code_format check (code ~ '^[A-Z][A-Z0-9_]{1,29}$'),
    constraint training_levels_name_length check (char_length(name) between 2 and 60),
    constraint training_levels_sequence_range check (sequence between 1 and 99),
    constraint training_levels_duration_range check (duration_months is null or duration_months between 1 and 60),
    constraint training_levels_description_length check (description is null or char_length(description) <= 500)
);

create table public.training_requirements (
    id uuid primary key default gen_random_uuid(),
    organisation_id uuid not null references public.organisations (id) on delete restrict,
    level_id uuid not null references public.training_levels (id) on delete restrict,
    category text not null,
    title text not null,
    description text,
    mandatory boolean not null default true,
    requires_approval boolean not null default false,
    sequence integer not null default 1,
    active boolean not null default true,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),
    updated_by uuid references auth.users (id) on delete set null,
    constraint training_requirements_category_valid check (category in (
        'scouting_knowledge', 'knots_lashings', 'first_aid', 'pioneering', 'fire_cooking', 'estimation',
        'mapping', 'signalling', 'hikes', 'projects', 'exercise_yoga', 'proficiency_badges', 'other')),
    constraint training_requirements_title_length check (char_length(title) between 3 and 200),
    constraint training_requirements_description_length check (description is null or char_length(description) <= 1000),
    constraint training_requirements_sequence_range check (sequence between 1 and 999)
);

create index training_requirements_level_idx on public.training_requirements (level_id, sequence);

create table public.badges (
    id uuid primary key default gen_random_uuid(),
    organisation_id uuid not null references public.organisations (id) on delete restrict,
    code text not null,
    name text not null,
    description text,
    requires_approval boolean not null default true,
    active boolean not null default true,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),
    updated_by uuid references auth.users (id) on delete set null,
    constraint badges_code_unique unique (organisation_id, code),
    constraint badges_code_format check (code ~ '^[A-Z][A-Z0-9_]{1,39}$'),
    constraint badges_name_length check (char_length(name) between 2 and 60),
    constraint badges_description_length check (description is null or char_length(description) <= 500)
);

-- ---------------------------------------------------------------------------
-- 3. Members' progress and badges
-- ---------------------------------------------------------------------------

create table public.member_requirement_progress (
    id uuid primary key default gen_random_uuid(),
    member_id uuid not null references public.members (id) on delete restrict,
    requirement_id uuid not null references public.training_requirements (id) on delete restrict,
    status text not null,
    completed_on date,
    assessor_name text,
    score numeric(5, 2),
    notes text,
    submitted_by uuid references auth.users (id) on delete set null,
    submitted_by_name text,
    submitted_at timestamptz,
    verified_by uuid references auth.users (id) on delete set null,
    verified_by_name text,
    verified_at timestamptz,
    approved_by uuid references auth.users (id) on delete set null,
    approved_by_name text,
    approved_at timestamptz,
    -- The latest verifier/approver note: why rework is needed, or a remark.
    decision_note text,
    updated_at timestamptz not null default now(),
    updated_by uuid references auth.users (id) on delete set null,
    constraint member_requirement_progress_one unique (member_id, requirement_id),
    constraint member_requirement_progress_status_valid
        check (status in ('in_training', 'submitted', 'verified', 'approved', 'rework')),
    constraint member_requirement_progress_completed_when_submitted
        check (status not in ('submitted', 'verified', 'approved') or completed_on is not null),
    constraint member_requirement_progress_score_range check (score is null or score between 0 and 100),
    constraint member_requirement_progress_assessor_length check (assessor_name is null or char_length(assessor_name) <= 100),
    constraint member_requirement_progress_notes_length check (notes is null or char_length(notes) <= 1000),
    constraint member_requirement_progress_note_length check (decision_note is null or char_length(decision_note) <= 500)
);

create index member_requirement_progress_status_idx on public.member_requirement_progress (status)
    where status in ('submitted', 'verified');

create sequence private.badge_number_seq;

create table public.member_badges (
    id uuid primary key default gen_random_uuid(),
    member_id uuid not null references public.members (id) on delete restrict,
    badge_id uuid not null references public.badges (id) on delete restrict,
    status text not null,
    result text not null,
    assessed_on date not null,
    examiner_name text not null,
    evidence_note text,
    submitted_by uuid references auth.users (id) on delete set null,
    submitted_by_name text,
    submitted_at timestamptz,
    verified_by uuid references auth.users (id) on delete set null,
    verified_by_name text,
    verified_at timestamptz,
    issued_by uuid references auth.users (id) on delete set null,
    issued_by_name text,
    issued_at timestamptz,
    issued_on date,
    badge_number text unique,
    decision_note text,
    updated_at timestamptz not null default now(),
    updated_by uuid references auth.users (id) on delete set null,
    constraint member_badges_one unique (member_id, badge_id),
    constraint member_badges_status_valid
        check (status in ('not_passed', 'submitted', 'verified', 'issued', 'rework')),
    constraint member_badges_result_valid check (result in ('pass', 'fail')),
    constraint member_badges_issued_complete
        check ((status = 'issued') = (badge_number is not null and issued_on is not null)),
    constraint member_badges_examiner_length check (char_length(examiner_name) between 2 and 100),
    constraint member_badges_evidence_length check (evidence_note is null or char_length(evidence_note) <= 1000),
    constraint member_badges_note_length check (decision_note is null or char_length(decision_note) <= 500)
);

create index member_badges_status_idx on public.member_badges (status) where status in ('submitted', 'verified');

-- ---------------------------------------------------------------------------
-- 4. Row-level security: clients read only; writes go through functions
-- ---------------------------------------------------------------------------

/** The caller is an active user with any role in the organisation. */
create function private.in_organisation(p_organisation_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
    select private.is_active_user()
       and exists (
           select 1 from public.user_assignments as a
           where a.user_id = auth.uid() and a.organisation_id = p_organisation_id
       );
$$;

revoke all on function private.in_organisation(uuid) from public, anon;
grant execute on function private.in_organisation(uuid) to authenticated;

/** The caller is the member, or has the permission over the member's unit. */
create function private.can_see_member(p_member_id uuid, p_permission_code text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
    select exists (
        select 1 from public.members as m
        where m.id = p_member_id
          and ((m.user_id = auth.uid() and private.is_active_user())
               or private.has_permission_over(
                   p_permission_code, m.organisation_id, m.district_id, m.school_id, m.unit_id))
    );
$$;

revoke all on function private.can_see_member(uuid, text) from public, anon;
grant execute on function private.can_see_member(uuid, text) to authenticated;

alter table public.training_levels enable row level security;
alter table public.training_requirements enable row level security;
alter table public.badges enable row level security;
alter table public.member_requirement_progress enable row level security;
alter table public.member_badges enable row level security;

revoke all on public.training_levels, public.training_requirements, public.badges,
    public.member_requirement_progress, public.member_badges from public, anon, authenticated;
grant select on public.training_levels, public.training_requirements, public.badges,
    public.member_requirement_progress, public.member_badges to authenticated;

create policy training_levels_select_in_organisation
    on public.training_levels for select to authenticated
    using (private.in_organisation(organisation_id));
create policy training_requirements_select_in_organisation
    on public.training_requirements for select to authenticated
    using (private.in_organisation(organisation_id));
create policy badges_select_in_organisation
    on public.badges for select to authenticated
    using (private.in_organisation(organisation_id));
create policy member_requirement_progress_select_own_or_scope
    on public.member_requirement_progress for select to authenticated
    using (private.can_see_member(member_id, 'training.read'));
create policy member_badges_select_own_or_scope
    on public.member_badges for select to authenticated
    using (private.can_see_member(member_id, 'training.read'));

-- ---------------------------------------------------------------------------
-- 5. HSGA defaults for every organisation
-- ---------------------------------------------------------------------------

create function private.seed_training_defaults(p_organisation_id uuid)
returns void
language sql
security definer
set search_path = ''
as $$
    insert into public.training_levels (organisation_id, code, name, sequence, duration_months)
    values
        (p_organisation_id, 'PRAVESHIKA', 'Praveshika', 1, 3),
        (p_organisation_id, 'KOMAL_PAD', 'Komal Pad', 2, 6),
        (p_organisation_id, 'DHRUV_PAD', 'Dhruv Pad', 3, 9),
        (p_organisation_id, 'GURUPADH', 'Gurupadh', 4, 12),
        (p_organisation_id, 'RAJYA_PURASKAR', 'Rajya Puraskar', 5, 6)
    on conflict (organisation_id, code) do nothing;

    insert into public.badges (organisation_id, code, name)
    select p_organisation_id, upper(replace(name, ' ', '_')), name
    from unnest(array[
        'Cook', 'Friend to Animal', 'Debater', 'Community Singer', 'Gardener', 'Cyclist', 'Athlete',
        'Swimmer', 'Reader', 'Citizen', 'Camper', 'Yoga', 'Entertainer', 'Climber', 'Hiking',
        'Path Finder', 'Folk Dancer', 'Computer Awareness', 'Pioneer']) as name
    on conflict (organisation_id, code) do nothing;
$$;

revoke all on function private.seed_training_defaults(uuid) from public, anon, authenticated;

create function private.organisation_training_defaults()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
    perform private.seed_training_defaults(new.id);
    return new;
end;
$$;

revoke all on function private.organisation_training_defaults() from public, anon, authenticated;

create trigger organisations_training_defaults
after insert on public.organisations
for each row execute function private.organisation_training_defaults();

select private.seed_training_defaults(id) from public.organisations;

-- ---------------------------------------------------------------------------
-- 6. Configuration (Super Admin)
-- ---------------------------------------------------------------------------

create function private.actor_name()
returns text
language sql
stable
security definer
set search_path = ''
as $$
    select p.display_name from public.profiles as p where p.id = auth.uid();
$$;

revoke all on function private.actor_name() from public, anon, authenticated;

/** Create (p_id null) or update a level. Keys: code, name, sequence, duration_months, description, active. */
create function public.save_training_level(p_id uuid, p_organisation_id uuid, p_details jsonb)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_old public.training_levels%rowtype;
    v_new jsonb;
    v_org uuid := p_organisation_id;
    v_id uuid := p_id;
begin
    if p_id is not null then
        select * into v_old from public.training_levels where id = p_id for update;
        if v_old.id is null then
            raise exception 'Level not found' using errcode = '42501';
        end if;
        v_org := v_old.organisation_id;
    end if;
    if not private.has_permission('training.configure', v_org) then
        raise exception 'Not allowed to change the syllabus' using errcode = '42501';
    end if;

    v_new := jsonb_build_object(
        'code', upper(private.clean(p_details ->> 'code')),
        'name', private.clean(p_details ->> 'name'),
        'sequence', (p_details ->> 'sequence')::integer,
        'duration_months', nullif(p_details ->> 'duration_months', '')::integer,
        'description', private.clean(p_details ->> 'description'),
        'active', coalesce((p_details ->> 'active')::boolean, true));
    if v_new ->> 'code' is null or v_new ->> 'name' is null or v_new ->> 'sequence' is null then
        raise exception 'Code, name and order are required' using errcode = '22023';
    end if;

    if p_id is null then
        insert into public.training_levels (organisation_id, code, name, sequence, duration_months, description, active, updated_by)
        values (v_org, v_new ->> 'code', v_new ->> 'name', (v_new ->> 'sequence')::integer,
                (v_new ->> 'duration_months')::integer, v_new ->> 'description', (v_new ->> 'active')::boolean, auth.uid())
        returning id into v_id;
        perform private.audit(v_org, 'training_level.created', 'training_level', v_id, v_new);
    else
        update public.training_levels set
            code = v_new ->> 'code', name = v_new ->> 'name', sequence = (v_new ->> 'sequence')::integer,
            duration_months = (v_new ->> 'duration_months')::integer, description = v_new ->> 'description',
            active = (v_new ->> 'active')::boolean, updated_at = now(), updated_by = auth.uid()
        where id = p_id;
        perform private.audit(v_org, 'training_level.updated', 'training_level', p_id,
            private.diff(to_jsonb(v_old) - 'id' - 'organisation_id' - 'created_at' - 'updated_at' - 'updated_by', v_new));
    end if;
    return v_id;
end;
$$;

/** Create (p_id null) or update a requirement. Keys: category, title, description, mandatory, requires_approval, sequence, active. */
create function public.save_training_requirement(p_id uuid, p_level_id uuid, p_details jsonb)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_level public.training_levels%rowtype;
    v_old public.training_requirements%rowtype;
    v_new jsonb;
    v_id uuid := p_id;
begin
    if p_id is not null then
        select * into v_old from public.training_requirements where id = p_id for update;
        if v_old.id is null then
            raise exception 'Requirement not found' using errcode = '42501';
        end if;
        if p_level_id is distinct from v_old.level_id then
            raise exception 'A requirement cannot move to another level; add a new one instead' using errcode = '22023';
        end if;
    end if;
    select * into v_level from public.training_levels where id = p_level_id;
    if v_level.id is null or not private.has_permission('training.configure', v_level.organisation_id) then
        raise exception 'Not allowed to change the syllabus' using errcode = '42501';
    end if;

    v_new := jsonb_build_object(
        'category', private.clean(p_details ->> 'category'),
        'title', private.clean(p_details ->> 'title'),
        'description', private.clean(p_details ->> 'description'),
        'mandatory', coalesce((p_details ->> 'mandatory')::boolean, true),
        'requires_approval', coalesce((p_details ->> 'requires_approval')::boolean, false),
        'sequence', coalesce((p_details ->> 'sequence')::integer, 1),
        'active', coalesce((p_details ->> 'active')::boolean, true));
    if v_new ->> 'category' is null or v_new ->> 'title' is null then
        raise exception 'Category and title are required' using errcode = '22023';
    end if;

    if p_id is null then
        insert into public.training_requirements (
            organisation_id, level_id, category, title, description, mandatory, requires_approval, sequence, active, updated_by)
        values (
            v_level.organisation_id, v_level.id, v_new ->> 'category', v_new ->> 'title', v_new ->> 'description',
            (v_new ->> 'mandatory')::boolean, (v_new ->> 'requires_approval')::boolean,
            (v_new ->> 'sequence')::integer, (v_new ->> 'active')::boolean, auth.uid())
        returning id into v_id;
        perform private.audit(v_level.organisation_id, 'training_requirement.created', 'training_requirement', v_id,
            v_new || jsonb_build_object('level_id', v_level.id));
    else
        update public.training_requirements set
            category = v_new ->> 'category', title = v_new ->> 'title', description = v_new ->> 'description',
            mandatory = (v_new ->> 'mandatory')::boolean, requires_approval = (v_new ->> 'requires_approval')::boolean,
            sequence = (v_new ->> 'sequence')::integer, active = (v_new ->> 'active')::boolean,
            updated_at = now(), updated_by = auth.uid()
        where id = p_id;
        perform private.audit(v_level.organisation_id, 'training_requirement.updated', 'training_requirement', p_id,
            private.diff(to_jsonb(v_old), v_new));
    end if;
    return v_id;
end;
$$;

/** Create (p_id null) or update a badge. Keys: code, name, description, requires_approval, active. */
create function public.save_badge(p_id uuid, p_organisation_id uuid, p_details jsonb)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_old public.badges%rowtype;
    v_new jsonb;
    v_org uuid := p_organisation_id;
    v_id uuid := p_id;
begin
    if p_id is not null then
        select * into v_old from public.badges where id = p_id for update;
        if v_old.id is null then
            raise exception 'Badge not found' using errcode = '42501';
        end if;
        v_org := v_old.organisation_id;
    end if;
    if not private.has_permission('training.configure', v_org) then
        raise exception 'Not allowed to change the badge list' using errcode = '42501';
    end if;

    v_new := jsonb_build_object(
        'code', upper(private.clean(p_details ->> 'code')),
        'name', private.clean(p_details ->> 'name'),
        'description', private.clean(p_details ->> 'description'),
        'requires_approval', coalesce((p_details ->> 'requires_approval')::boolean, true),
        'active', coalesce((p_details ->> 'active')::boolean, true));
    if v_new ->> 'code' is null or v_new ->> 'name' is null then
        raise exception 'Code and name are required' using errcode = '22023';
    end if;

    if p_id is null then
        insert into public.badges (organisation_id, code, name, description, requires_approval, active, updated_by)
        values (v_org, v_new ->> 'code', v_new ->> 'name', v_new ->> 'description',
                (v_new ->> 'requires_approval')::boolean, (v_new ->> 'active')::boolean, auth.uid())
        returning id into v_id;
        perform private.audit(v_org, 'badge.created', 'badge', v_id, v_new);
    else
        update public.badges set
            code = v_new ->> 'code', name = v_new ->> 'name', description = v_new ->> 'description',
            requires_approval = (v_new ->> 'requires_approval')::boolean, active = (v_new ->> 'active')::boolean,
            updated_at = now(), updated_by = auth.uid()
        where id = p_id;
        perform private.audit(v_org, 'badge.updated', 'badge', p_id, private.diff(to_jsonb(v_old), v_new));
    end if;
    return v_id;
end;
$$;

-- ---------------------------------------------------------------------------
-- 7. Recording progress (unit leader)
-- ---------------------------------------------------------------------------

/** Today in India Standard Time (same as attendance). */
create function private.training_today()
returns date
language sql
stable
set search_path = ''
as $$
    select (now() at time zone 'Asia/Kolkata')::date;
$$;

revoke all on function private.training_today() from public, anon, authenticated;

/** The member, if the caller may record training for them; raises otherwise. */
create function private.member_for_training(p_member_id uuid, p_permission_code text)
returns public.members
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
    v_member public.members%rowtype;
begin
    select * into v_member from public.members where id = p_member_id;
    if v_member.id is null
       or not private.has_permission_over(
           p_permission_code, v_member.organisation_id, v_member.district_id, v_member.school_id, v_member.unit_id) then
        raise exception 'Not allowed for this member' using errcode = '42501';
    end if;
    return v_member;
end;
$$;

revoke all on function private.member_for_training(uuid, text) from public, anon, authenticated;

/**
 * Record a member's progress on one requirement.
 * Keys: status ('in_training' or 'submitted'), completed_on (required to submit),
 * assessor_name, score (0–100), notes. Not allowed once verified.
 */
create function public.record_training_progress(p_member_id uuid, p_requirement_id uuid, p_details jsonb)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_member public.members := private.member_for_training(p_member_id, 'training.record');
    v_requirement public.training_requirements%rowtype;
    v_old public.member_requirement_progress%rowtype;
    v_status text := private.clean(p_details ->> 'status');
    v_completed date := nullif(p_details ->> 'completed_on', '')::date;
    v_score numeric := nullif(p_details ->> 'score', '')::numeric;
    v_new jsonb;
    v_id uuid;
begin
    if v_member.status <> 'active' then
        raise exception 'Progress can be recorded only for active members' using errcode = '22023';
    end if;
    select * into v_requirement from public.training_requirements where id = p_requirement_id;
    if v_requirement.id is null or v_requirement.organisation_id <> v_member.organisation_id then
        raise exception 'Requirement not found' using errcode = '22023';
    end if;
    if not v_requirement.active then
        raise exception 'This requirement is no longer in use' using errcode = '22023';
    end if;
    if v_status is null or v_status not in ('in_training', 'submitted') then
        raise exception 'Choose in training or submitted' using errcode = '22023';
    end if;
    if v_status = 'submitted' and v_completed is null then
        raise exception 'Enter the date it was completed before submitting' using errcode = '22023';
    end if;
    if v_completed is not null and (v_completed > private.training_today() or v_completed < date '2000-01-01') then
        raise exception 'The completion date cannot be in the future' using errcode = '22023';
    end if;

    select * into v_old from public.member_requirement_progress
    where member_id = p_member_id and requirement_id = p_requirement_id
    for update;
    if v_old.status in ('verified', 'approved') then
        raise exception 'Already verified; it cannot be changed here' using errcode = '22023';
    end if;

    v_new := jsonb_build_object(
        'status', v_status,
        'completed_on', v_completed,
        'assessor_name', private.clean(p_details ->> 'assessor_name'),
        'score', v_score,
        'notes', private.clean(p_details ->> 'notes'));

    if v_old.id is null then
        insert into public.member_requirement_progress (
            member_id, requirement_id, status, completed_on, assessor_name, score, notes,
            submitted_by, submitted_by_name, submitted_at, updated_by)
        values (
            p_member_id, p_requirement_id, v_status, v_completed, v_new ->> 'assessor_name', v_score, v_new ->> 'notes',
            case when v_status = 'submitted' then auth.uid() end,
            case when v_status = 'submitted' then private.actor_name() end,
            case when v_status = 'submitted' then now() end,
            auth.uid())
        returning id into v_id;
    else
        update public.member_requirement_progress set
            status = v_status, completed_on = v_completed, assessor_name = v_new ->> 'assessor_name',
            score = v_score, notes = v_new ->> 'notes',
            submitted_by = case when v_status = 'submitted' then auth.uid() end,
            submitted_by_name = case when v_status = 'submitted' then private.actor_name() end,
            submitted_at = case when v_status = 'submitted' then now() end,
            updated_at = now(), updated_by = auth.uid()
        where id = v_old.id
        returning id into v_id;
    end if;

    perform private.audit(v_member.organisation_id, 'training.progress_recorded', 'member_requirement_progress', v_id,
        jsonb_build_object('member_id', p_member_id, 'requirement_id', p_requirement_id)
        || private.diff(
               jsonb_build_object('status', v_old.status, 'completed_on', v_old.completed_on,
                                  'assessor_name', v_old.assessor_name, 'score', v_old.score, 'notes', v_old.notes),
               v_new));
    return v_id;
end;
$$;

/**
 * Record a badge assessment. Keys: assessed_on, examiner_name, result ('pass' or 'fail'), evidence_note.
 * A pass is submitted for verification; a fail is kept as not passed and can be re-assessed.
 */
create function public.record_badge_assessment(p_member_id uuid, p_badge_id uuid, p_details jsonb)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_member public.members := private.member_for_training(p_member_id, 'training.record');
    v_badge public.badges%rowtype;
    v_old public.member_badges%rowtype;
    v_result text := private.clean(p_details ->> 'result');
    v_assessed date := nullif(p_details ->> 'assessed_on', '')::date;
    v_examiner text := private.clean(p_details ->> 'examiner_name');
    v_status text;
    v_id uuid;
begin
    if v_member.status <> 'active' then
        raise exception 'Badges can be recorded only for active members' using errcode = '22023';
    end if;
    select * into v_badge from public.badges where id = p_badge_id;
    if v_badge.id is null or v_badge.organisation_id <> v_member.organisation_id or not v_badge.active then
        raise exception 'Badge not found' using errcode = '22023';
    end if;
    if v_result is null or v_result not in ('pass', 'fail') then
        raise exception 'Choose pass or fail' using errcode = '22023';
    end if;
    if v_assessed is null or v_assessed > private.training_today() or v_assessed < date '2000-01-01' then
        raise exception 'Enter the assessment date (not in the future)' using errcode = '22023';
    end if;
    if v_examiner is null then
        raise exception 'Enter the examiner''s name' using errcode = '22023';
    end if;

    select * into v_old from public.member_badges where member_id = p_member_id and badge_id = p_badge_id for update;
    if v_old.status in ('verified', 'issued') then
        raise exception 'This badge is already verified; it cannot be changed here' using errcode = '22023';
    end if;
    v_status := case when v_result = 'pass' then 'submitted' else 'not_passed' end;

    if v_old.id is null then
        insert into public.member_badges (
            member_id, badge_id, status, result, assessed_on, examiner_name, evidence_note,
            submitted_by, submitted_by_name, submitted_at, updated_by)
        values (
            p_member_id, p_badge_id, v_status, v_result, v_assessed, v_examiner,
            private.clean(p_details ->> 'evidence_note'), auth.uid(), private.actor_name(), now(), auth.uid())
        returning id into v_id;
    else
        update public.member_badges set
            status = v_status, result = v_result, assessed_on = v_assessed, examiner_name = v_examiner,
            evidence_note = private.clean(p_details ->> 'evidence_note'),
            submitted_by = auth.uid(), submitted_by_name = private.actor_name(), submitted_at = now(),
            updated_at = now(), updated_by = auth.uid()
        where id = v_old.id
        returning id into v_id;
    end if;

    perform private.audit(v_member.organisation_id, 'badge.assessed', 'member_badge', v_id,
        jsonb_build_object('member_id', p_member_id, 'badge_id', p_badge_id, 'result', v_result,
                           'assessed_on', v_assessed, 'examiner_name', v_examiner, 'previous_status', v_old.status));
    return v_id;
end;
$$;

-- ---------------------------------------------------------------------------
-- 8. Verification and approval
-- ---------------------------------------------------------------------------

/** Verify or approve submitted progress, or send it back. p_decision: 'verified', 'approved' or 'rework'. Returns the new status. */
create function public.decide_training_progress(p_progress_id uuid, p_decision text, p_note text default null)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_row public.member_requirement_progress%rowtype;
    v_requirement public.training_requirements%rowtype;
    v_member public.members%rowtype;
    v_note text := private.clean(p_note);
    v_step text;
    v_status text;
begin
    select * into v_row from public.member_requirement_progress where id = p_progress_id for update;
    if v_row.id is null then
        raise exception 'Not found' using errcode = '42501';
    end if;
    select * into v_requirement from public.training_requirements where id = v_row.requirement_id;
    select * into v_member from public.members where id = v_row.member_id;

    v_step := case
        when v_row.status = 'submitted' then 'verify'
        when v_row.status = 'verified' and v_requirement.requires_approval then 'approve'
    end;
    if v_step is null then
        raise exception 'There is nothing waiting for a decision' using errcode = '22023';
    end if;
    if not private.has_permission_over('training.' || v_step, v_member.organisation_id, v_member.district_id,
                                       v_member.school_id, v_member.unit_id) then
        raise exception 'Not allowed to % this', v_step using errcode = '42501';
    end if;
    if auth.uid() = v_row.submitted_by or (v_step = 'approve' and auth.uid() = v_row.verified_by) then
        raise exception 'Someone else must %: you were involved earlier', v_step using errcode = '42501';
    end if;
    if p_decision is null or p_decision not in ('rework', case when v_step = 'verify' then 'verified' else 'approved' end) then
        raise exception 'Choose % or rework', case when v_step = 'verify' then 'verified' else 'approved' end
            using errcode = '22023';
    end if;
    if p_decision = 'rework' and (v_note is null or char_length(v_note) < 5) then
        raise exception 'Say what needs to be redone (at least 5 characters)' using errcode = '22023';
    end if;

    v_status := p_decision;
    update public.member_requirement_progress set
        status = v_status,
        verified_by = case when v_step = 'verify' and v_status = 'verified' then auth.uid()
                           when v_status = 'rework' then null else verified_by end,
        verified_by_name = case when v_step = 'verify' and v_status = 'verified' then private.actor_name()
                                when v_status = 'rework' then null else verified_by_name end,
        verified_at = case when v_step = 'verify' and v_status = 'verified' then now()
                           when v_status = 'rework' then null else verified_at end,
        approved_by = case when v_status = 'approved' then auth.uid() end,
        approved_by_name = case when v_status = 'approved' then private.actor_name() end,
        approved_at = case when v_status = 'approved' then now() end,
        decision_note = v_note,
        updated_at = now(), updated_by = auth.uid()
    where id = v_row.id;

    perform private.audit(v_member.organisation_id,
        case v_status when 'rework' then 'training.rework' when 'verified' then 'training.verified' else 'training.approved' end,
        'member_requirement_progress', v_row.id,
        jsonb_build_object('member_id', v_member.id, 'requirement_id', v_requirement.id, 'step', v_step, 'note', v_note));
    return v_status;
end;
$$;

/** Verify or issue a passed badge, or send it back. p_decision: 'verified', 'issued' or 'rework'. Returns the new status. */
create function public.decide_badge(p_member_badge_id uuid, p_decision text, p_note text default null)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_row public.member_badges%rowtype;
    v_badge public.badges%rowtype;
    v_member public.members%rowtype;
    v_note text := private.clean(p_note);
    v_step text;
    v_status text;
    v_accept text;
begin
    select * into v_row from public.member_badges where id = p_member_badge_id for update;
    if v_row.id is null then
        raise exception 'Not found' using errcode = '42501';
    end if;
    select * into v_badge from public.badges where id = v_row.badge_id;
    select * into v_member from public.members where id = v_row.member_id;

    v_step := case
        when v_row.status = 'submitted' then 'verify'
        when v_row.status = 'verified' then 'approve'
    end;
    if v_step is null then
        raise exception 'There is nothing waiting for a decision' using errcode = '22023';
    end if;
    if not private.has_permission_over('training.' || v_step, v_member.organisation_id, v_member.district_id,
                                       v_member.school_id, v_member.unit_id) then
        raise exception 'Not allowed to % this', v_step using errcode = '42501';
    end if;
    if auth.uid() = v_row.submitted_by or (v_step = 'approve' and auth.uid() = v_row.verified_by) then
        raise exception 'Someone else must %: you were involved earlier', v_step using errcode = '42501';
    end if;
    -- Verifying a badge that needs no approval issues it at once.
    v_accept := case when v_step = 'verify' and v_badge.requires_approval then 'verified' else 'issued' end;
    if p_decision is null or p_decision not in ('rework', v_accept) then
        raise exception 'Choose % or rework', v_accept using errcode = '22023';
    end if;
    if p_decision = 'rework' and (v_note is null or char_length(v_note) < 5) then
        raise exception 'Say what needs to be redone (at least 5 characters)' using errcode = '22023';
    end if;

    v_status := p_decision;
    update public.member_badges set
        status = v_status,
        verified_by = case when v_step = 'verify' and v_status <> 'rework' then auth.uid()
                           when v_status = 'rework' then null else verified_by end,
        verified_by_name = case when v_step = 'verify' and v_status <> 'rework' then private.actor_name()
                                when v_status = 'rework' then null else verified_by_name end,
        verified_at = case when v_step = 'verify' and v_status <> 'rework' then now()
                           when v_status = 'rework' then null else verified_at end,
        issued_by = case when v_status = 'issued' then auth.uid() end,
        issued_by_name = case when v_status = 'issued' then private.actor_name() end,
        issued_at = case when v_status = 'issued' then now() end,
        issued_on = case when v_status = 'issued' then private.training_today() end,
        badge_number = case when v_status = 'issued'
                            then 'HSGA-TG-B-' || lpad(nextval('private.badge_number_seq')::text, 6, '0') end,
        decision_note = v_note,
        updated_at = now(), updated_by = auth.uid()
    where id = v_row.id;

    perform private.audit(v_member.organisation_id,
        case v_status when 'rework' then 'badge.rework' when 'verified' then 'badge.verified' else 'badge.issued' end,
        'member_badge', v_row.id,
        jsonb_build_object('member_id', v_member.id, 'badge_id', v_badge.id, 'step', v_step, 'note', v_note));
    return v_status;
end;
$$;

-- ---------------------------------------------------------------------------
-- 9. Work waiting for the caller (runs as the caller: RLS decides the scope)
-- ---------------------------------------------------------------------------

create function public.training_queue()
returns table (
    id uuid,
    kind text,
    step text,
    member_id uuid,
    member_code text,
    full_name text,
    unit_id uuid,
    item_name text,
    level_name text,
    category text,
    done_on date,
    assessor_name text,
    score numeric,
    notes text,
    submitted_by_name text,
    submitted_at timestamptz,
    verified_by_name text,
    requires_approval boolean
)
language sql
stable
security invoker
set search_path = ''
as $$
    select p.id, 'requirement', case p.status when 'submitted' then 'verify' else 'approve' end,
           m.id, m.member_code, m.full_name, m.unit_id, r.title, l.name, r.category,
           p.completed_on, p.assessor_name, p.score, p.notes, p.submitted_by_name, p.submitted_at, p.verified_by_name,
           r.requires_approval
    from public.member_requirement_progress as p
    join public.members as m on m.id = p.member_id
    join public.training_requirements as r on r.id = p.requirement_id
    join public.training_levels as l on l.id = r.level_id
    where (p.status = 'submitted'
           and p.submitted_by is distinct from auth.uid()
           and private.has_permission_over('training.verify', m.organisation_id, m.district_id, m.school_id, m.unit_id))
       or (p.status = 'verified' and r.requires_approval
           and auth.uid() is distinct from p.submitted_by and auth.uid() is distinct from p.verified_by
           and private.has_permission_over('training.approve', m.organisation_id, m.district_id, m.school_id, m.unit_id))
    union all
    select b.id, 'badge', case b.status when 'submitted' then 'verify' else 'approve' end,
           m.id, m.member_code, m.full_name, m.unit_id, g.name, null, null,
           b.assessed_on, b.examiner_name, null, b.evidence_note, b.submitted_by_name, b.submitted_at, b.verified_by_name,
           g.requires_approval
    from public.member_badges as b
    join public.members as m on m.id = b.member_id
    join public.badges as g on g.id = b.badge_id
    where (b.status = 'submitted'
           and b.submitted_by is distinct from auth.uid()
           and private.has_permission_over('training.verify', m.organisation_id, m.district_id, m.school_id, m.unit_id))
       or (b.status = 'verified'
           and auth.uid() is distinct from b.submitted_by and auth.uid() is distinct from b.verified_by
           and private.has_permission_over('training.approve', m.organisation_id, m.district_id, m.school_id, m.unit_id))
    order by 16;
$$;

-- ---------------------------------------------------------------------------
-- 10. Grants
-- ---------------------------------------------------------------------------

revoke all on function public.save_training_level(uuid, uuid, jsonb) from public, anon;
revoke all on function public.save_training_requirement(uuid, uuid, jsonb) from public, anon;
revoke all on function public.save_badge(uuid, uuid, jsonb) from public, anon;
revoke all on function public.record_training_progress(uuid, uuid, jsonb) from public, anon;
revoke all on function public.record_badge_assessment(uuid, uuid, jsonb) from public, anon;
revoke all on function public.decide_training_progress(uuid, text, text) from public, anon;
revoke all on function public.decide_badge(uuid, text, text) from public, anon;
revoke all on function public.training_queue() from public, anon;

grant execute on function public.save_training_level(uuid, uuid, jsonb) to authenticated;
grant execute on function public.save_training_requirement(uuid, uuid, jsonb) to authenticated;
grant execute on function public.save_badge(uuid, uuid, jsonb) to authenticated;
grant execute on function public.record_training_progress(uuid, uuid, jsonb) to authenticated;
grant execute on function public.record_badge_assessment(uuid, uuid, jsonb) to authenticated;
grant execute on function public.decide_training_progress(uuid, text, text) to authenticated;
grant execute on function public.decide_badge(uuid, text, text) to authenticated;
grant execute on function public.training_queue() to authenticated;
