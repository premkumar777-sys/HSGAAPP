-- Permission checks that stay fast at full size (1,500 members, a year of
-- attendance). Found by supabase/scripts/seed-scale-test-data.sh: the
-- training queue, reports and audit log pages hit the 8-second limit.
--
-- Two causes, two fixes. No rule changes: who may see or do what is
-- exactly as before (the pgTAP suite checks it).
--
-- 1. The helpers were SQL functions calling SQL functions. PostgreSQL
--    re-plans an inner SQL function on every call of the outer one, so each
--    row-level check cost about 1 ms. The same bodies in PL/pgSQL keep their
--    plans for the session: about 6x faster everywhere they are used.
--
-- 2. The read policies of the biggest tables ran a check per row (attendance
--    marks even re-ran the session policy for each of their rows). They now
--    test membership in a list worked out once per query:
--    private.units_with_permission(code) = the units the user may act on.
--    Members, attendance sessions and exceptions all carry their unit, and
--    composite foreign keys tie their organisation, district and school to
--    that unit's, so "unit is in the list" is exactly
--    has_permission_over(code, organisation, district, school, unit).

-- ---------------------------------------------------------------------------
-- 1. Same checks, PL/pgSQL
-- ---------------------------------------------------------------------------

create or replace function private.is_unblocked_user()
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
    v_uid uuid := auth.uid();
begin
    return v_uid is not null
       and exists (
           select 1 from auth.users as u
           where u.id = v_uid
             and u.deleted_at is null
             and (u.banned_until is null or u.banned_until <= now())
       );
end;
$$;

create or replace function private.two_step_required(p_user_id uuid)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
    return exists (
               select 1 from auth.mfa_factors as f
               where f.user_id = p_user_id and f.factor_type = 'totp' and f.status = 'verified'
           )
        or exists (
               select 1
               from public.user_assignments as a
               join public.two_step_required_roles as r
                 on r.organisation_id = a.organisation_id and r.role_id = a.role_id
               where a.user_id = p_user_id
           );
end;
$$;

create or replace function private.is_active_user()
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
    return private.is_unblocked_user()
       and (
           coalesce(auth.jwt() ->> 'aal', '') = 'aal2'
           or not private.two_step_required(auth.uid())
       );
end;
$$;

create or replace function private.has_permission(
    p_permission_code text,
    p_organisation_id uuid,
    p_district_id uuid default null,
    p_school_id uuid default null,
    p_unit_id uuid default null
)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
    return private.is_active_user()
       and exists (
           select 1
           from public.user_assignments as assignment
           join public.role_permissions as role_permission
             on role_permission.role_id = assignment.role_id
           join public.permissions as permission
             on permission.id = role_permission.permission_id
           where assignment.user_id = auth.uid()
             and permission.code = p_permission_code
             and assignment.organisation_id = p_organisation_id
             and (p_district_id is null
                  or assignment.district_id is null
                  or assignment.district_id = p_district_id)
             and (p_school_id is null
                  or assignment.school_id is null
                  or assignment.school_id = p_school_id)
             and (p_unit_id is null
                  or assignment.unit_id is null
                  or assignment.unit_id = p_unit_id)
       );
end;
$$;

create or replace function private.has_permission_over(
    p_permission_code text,
    p_organisation_id uuid,
    p_district_id uuid default null,
    p_school_id uuid default null,
    p_unit_id uuid default null
)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
    return private.is_active_user()
       and exists (
           select 1
           from public.user_assignments as assignment
           join public.role_permissions as role_permission
             on role_permission.role_id = assignment.role_id
           join public.permissions as permission
             on permission.id = role_permission.permission_id
           where assignment.user_id = auth.uid()
             and permission.code = p_permission_code
             and assignment.organisation_id = p_organisation_id
             and (assignment.district_id is null
                  or assignment.district_id = p_district_id)
             and (assignment.school_id is null
                  or assignment.school_id = p_school_id)
             and (assignment.unit_id is null
                  or assignment.unit_id = p_unit_id)
       );
end;
$$;

create or replace function private.has_any_permission(p_permission_code text)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
    return private.is_active_user() and exists (
        select 1
        from public.user_assignments as a
        join public.role_permissions as rp on rp.role_id = a.role_id
        join public.permissions as p on p.id = rp.permission_id
        where a.user_id = auth.uid() and p.code = p_permission_code
    );
end;
$$;

create or replace function private.in_organisation(p_organisation_id uuid)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
    return private.is_active_user()
       and exists (
           select 1 from public.user_assignments as a
           where a.user_id = auth.uid() and a.organisation_id = p_organisation_id
       );
end;
$$;

create or replace function private.can_see_member(p_member_id uuid, p_permission_code text)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
    return exists (
        select 1 from public.members as m
        where m.id = p_member_id
          and ((m.user_id = auth.uid() and private.is_active_user())
               or private.has_permission_over(
                   p_permission_code, m.organisation_id, m.district_id, m.school_id, m.unit_id))
    );
end;
$$;

-- ---------------------------------------------------------------------------
-- 2. Lists worked out once per query
-- ---------------------------------------------------------------------------

-- The units on which the signed-in, active user holds the permission:
-- for each unit u, exactly has_permission_over(code, u.organisation_id,
-- u.district_id, u.school_id, u.id).
create function private.units_with_permission(p_permission_code text)
returns setof uuid
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
    if not private.is_active_user() then
        return;
    end if;
    return query
    select u.id
    from public.units as u
    where exists (
        select 1
        from public.user_assignments as assignment
        join public.role_permissions as role_permission
          on role_permission.role_id = assignment.role_id
        join public.permissions as permission
          on permission.id = role_permission.permission_id
        where assignment.user_id = auth.uid()
          and permission.code = p_permission_code
          and assignment.organisation_id = u.organisation_id
          and (assignment.district_id is null or assignment.district_id = u.district_id)
          and (assignment.school_id is null or assignment.school_id = u.school_id)
          and (assignment.unit_id is null or assignment.unit_id = u.id)
    );
end;
$$;

-- The members private.can_see_member(member, code) is true for.
create function private.members_visible(p_permission_code text)
returns setof uuid
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
    if not private.is_active_user() then
        return;
    end if;
    return query
    select m.id
    from public.members as m
    where m.user_id = auth.uid()
       or m.unit_id in (select private.units_with_permission(p_permission_code));
end;
$$;

revoke all on function private.units_with_permission(text) from public, anon;
revoke all on function private.members_visible(text) from public, anon;
grant execute on function private.units_with_permission(text) to authenticated;
grant execute on function private.members_visible(text) to authenticated;

-- ---------------------------------------------------------------------------
-- 3. Read policies of the biggest tables
-- ---------------------------------------------------------------------------

alter policy members_select_in_scope_or_self on public.members
    using (user_id = (select auth.uid())
           or unit_id in (select private.units_with_permission('members.read')));

alter policy attendance_sessions_select_in_scope on public.attendance_sessions
    using (unit_id in (select private.units_with_permission('attendance.read')));

-- A mark is visible with its session (whose policy now runs once per query,
-- not once per mark).
alter policy attendance_records_select_with_session on public.attendance_records
    using (session_id in (select s.id from public.attendance_sessions as s));

alter policy attendance_exceptions_select_for_correctors_or_self on public.attendance_exceptions
    using (attempted_by = (select auth.uid())
           or unit_id in (select private.units_with_permission('attendance.correct')));

alter policy member_requirement_progress_select_own_or_scope on public.member_requirement_progress
    using (member_id in (select private.members_visible('training.read')));

alter policy member_badges_select_own_or_scope on public.member_badges
    using (member_id in (select private.members_visible('training.read')));

alter policy certificates_select_own_or_scope on public.certificates
    using (member_id in (select private.members_visible('certificates.read')));

-- ---------------------------------------------------------------------------
-- 4. Documents list: school and member documents checked against lists
-- ---------------------------------------------------------------------------

-- The schools on which the active user holds the permission at school level:
-- for each school s, exactly has_permission_over(code, s.organisation_id,
-- s.district_id, s.id, null) (an assignment to a single unit does not count).
create function private.schools_with_permission(p_permission_code text)
returns setof uuid
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
    if not private.is_active_user() then
        return;
    end if;
    return query
    select s.id
    from public.schools as s
    where exists (
        select 1
        from public.user_assignments as assignment
        join public.role_permissions as role_permission
          on role_permission.role_id = assignment.role_id
        join public.permissions as permission
          on permission.id = role_permission.permission_id
        where assignment.user_id = auth.uid()
          and permission.code = p_permission_code
          and assignment.organisation_id = s.organisation_id
          and (assignment.district_id is null or assignment.district_id = s.district_id)
          and (assignment.school_id is null or assignment.school_id = s.id)
          and assignment.unit_id is null
    );
end;
$$;

revoke all on function private.schools_with_permission(text) from public, anon;

-- Same result as before. For school and member documents,
-- can_on_document_owner(code, type, owner) is "the school is in
-- schools_with_permission(code)" or "the member's unit is in
-- units_with_permission(code)"; leader and event documents (few) keep the
-- per-row check.
create or replace function public.list_documents(
    p_owner_type text default null,
    p_owner_id uuid default null,
    p_view text default 'active'
)
returns table (
    id uuid, owner_type text, owner_id uuid, owner_name text, owner_detail text, type_code text, type_name text,
    title text, issue_date date, expiry_date date, sensitive boolean, can_open boolean, can_manage boolean,
    status text, version_no integer, file_name text, mime_type text, size_bytes integer, uploaded_by_name text,
    uploaded_at timestamptz, archive_reason text
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
    v_today date := (now() at time zone 'Asia/Kolkata')::date;
    v_units_read uuid[];
    v_units_sensitive uuid[];
    v_units_manage uuid[];
    v_schools_read uuid[];
    v_schools_sensitive uuid[];
    v_schools_manage uuid[];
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

    v_units_read := array(select private.units_with_permission('documents.read'));
    v_units_sensitive := array(select private.units_with_permission('documents.sensitive'));
    v_units_manage := array(select private.units_with_permission('documents.manage'));
    v_schools_read := array(select private.schools_with_permission('documents.read'));
    v_schools_sensitive := array(select private.schools_with_permission('documents.sensitive'));
    v_schools_manage := array(select private.schools_with_permission('documents.manage'));

    return query
    with candidates as (
        select d.*, du.unit_id as member_unit_id
        from public.documents as d
        left join public.members as du on du.id = d.member_id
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
    ),
    checked as (
        select c.*,
               case c.owner_type
                   when 'school' then c.school_id = any (v_schools_read)
                   when 'member' then c.member_unit_id = any (v_units_read)
                   else private.can_on_document_owner('documents.read', c.owner_type,
                            coalesce(c.leader_user_id, c.event_id))
               end as may_read,
               case
                   when not c.sensitive then true
                   when c.owner_type = 'school' then c.school_id = any (v_schools_sensitive)
                   when c.owner_type = 'member' then c.member_unit_id = any (v_units_sensitive)
                   else private.can_on_document_owner('documents.sensitive', c.owner_type,
                            coalesce(c.leader_user_id, c.event_id))
               end as may_see_sensitive,
               case c.owner_type
                   when 'school' then c.school_id = any (v_schools_manage)
                   when 'member' then c.member_unit_id = any (v_units_manage)
                   else private.can_on_document_owner('documents.manage', c.owner_type,
                            coalesce(c.leader_user_id, c.event_id))
               end as may_manage
        from candidates as c
    ),
    visible as (
        select k.*, coalesce(k.may_read and k.may_see_sensitive, false) as may_open
        from checked as k
        where p_owner_type is not null or coalesce(k.may_read, false)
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
           v.issue_date, v.expiry_date, v.sensitive, v.may_open, coalesce(v.may_manage, false), v.status,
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
-- 5. Audit log: labels only for the page shown, not for every event
-- ---------------------------------------------------------------------------

create or replace function private.audit_query(
    p_from date, p_to date, p_actor_user_id uuid, p_module text, p_entity_id uuid,
    p_before_at timestamptz, p_before_id uuid, p_limit integer
)
returns table (
    id uuid, occurred_at timestamptz, actor_user_id uuid, actor_name text, actor_roles text, action text,
    entity_type text, entity_id uuid, entity_label text, details jsonb
)
language sql
stable
security definer
set search_path = ''
as $$
    select e.id, e.occurred_at, e.actor_user_id,
           case when e.actor_user_id is null then 'System'
                else coalesce(p.display_name, 'Deleted user') end,
           (select string_agg(distinct r.name, ', ')
            from public.user_assignments as a join public.roles as r on r.id = a.role_id
            where a.user_id = e.actor_user_id and a.organisation_id = e.organisation_id),
           e.action, e.entity_type, e.entity_id,
           private.audit_entity_label(e.entity_type, e.entity_id, e.details),
           e.details
    from (
        select x.*
        from public.audit_events as x
        -- The user's organisations, worked out once (as "in (select ...)"
        -- the function plan asked again for every event).
        where x.organisation_id = any (array(select private.audit_organisations()))
          and (p_from is null or x.occurred_at >= (p_from::timestamp at time zone 'Asia/Kolkata'))
          and (p_to is null or x.occurred_at < ((p_to + 1)::timestamp at time zone 'Asia/Kolkata'))
          and (p_actor_user_id is null or x.actor_user_id = p_actor_user_id)
          and (p_module is null or split_part(x.action, '.', 1) = p_module)
          and (p_entity_id is null or x.entity_id = p_entity_id)
          and (p_before_at is null or (x.occurred_at, x.id) < (p_before_at, p_before_id))
        order by x.occurred_at desc, x.id desc
        limit p_limit
    ) as e
    left join public.profiles as p on p.id = e.actor_user_id
    order by e.occurred_at desc, e.id desc;
$$;

-- ---------------------------------------------------------------------------
-- 6. Reports: attendance totalled once per unit instead of once per group
-- ---------------------------------------------------------------------------
-- Same figures: the sessions and marks counted are the ones the user may see
-- (the policies still apply), grouped by unit and then added up.

create or replace function public.report_summary(p_group text, p_from date, p_to date)
 RETURNS TABLE(group_id uuid, group_name text, district_name text, school_name text, schools_approved integer, schools_pending integer, units integer, members_active integer, scouts integer, guides integer, members_with_level integer, badges_issued integer, certificates_issued integer, rolls_taken integer, attendance_percentage numeric)
 LANGUAGE plpgsql
 STABLE
 SET search_path TO ''
AS $function$
begin
    if p_group is null or p_group not in ('district', 'school', 'unit') then
        raise exception 'Group by district, school or unit.' using errcode = '22023';
    end if;
    if p_from is null or p_to is null or p_from > p_to then
        raise exception 'Choose a start date on or before the end date.' using errcode = '22023';
    end if;

    return query
    with groups as (
        select d.id as gid, d.name as gname, null::text as dname, null::text as sname, d.name as sort1, ''::text as sort2
        from public.districts as d where p_group = 'district'
        union all
        select s.id, s.name, d.name, null::text, d.name, s.name
        from public.schools as s join public.districts as d on d.id = s.district_id where p_group = 'school'
        union all
        select u.id, u.name, d.name, s.name, d.name, s.name || ' / ' || u.name
        from public.units as u
        join public.schools as s on s.id = u.school_id
        join public.districts as d on d.id = u.district_id
        where p_group = 'unit'
    ),
    register as (
        select * from public.report_member_register(p_from, p_to)
    ),
    -- Attendance totalled once per unit, then added up per group.
    unit_rolls as (
        select s.unit_id, count(*) as rolls
        from public.attendance_sessions as s
        where s.session_date between p_from and p_to
        group by s.unit_id
    ),
    unit_marks as (
        select s.unit_id,
               count(*) filter (where r.status = 'present') as present,
               count(*) filter (where r.status in ('present', 'absent')) as counted
        from public.attendance_sessions as s
        join public.attendance_records as r on r.session_id = s.id
        where s.session_date between p_from and p_to
        group by s.unit_id
    ),
    unit_attendance as (
        select u.id as unit_id, u.district_id, u.school_id,
               coalesce(ro.rolls, 0) as rolls, coalesce(ma.present, 0) as present, coalesce(ma.counted, 0) as counted
        from public.units as u
        left join unit_rolls as ro on ro.unit_id = u.id
        left join unit_marks as ma on ma.unit_id = u.id
        where ro.unit_id is not null or ma.unit_id is not null
    )
    select g.gid, g.gname, g.dname, g.sname,
           case when p_group = 'unit' then null else
               (select count(*)::integer from public.schools as s
                where s.status = 'approved' and (s.district_id = g.gid or s.id = g.gid)) end,
           case when p_group = 'unit' then null else
               (select count(*)::integer from public.schools as s
                where s.status = 'pending' and (s.district_id = g.gid or s.id = g.gid)) end,
           (select count(*)::integer from public.units as u
            where u.district_id = g.gid or u.school_id = g.gid or u.id = g.gid),
           count(*) filter (where m.status = 'active')::integer,
           count(*) filter (where m.status = 'active' and m.wing = 'scouts')::integer,
           count(*) filter (where m.status = 'active' and m.wing = 'guides')::integer,
           count(*) filter (where m.status = 'active' and m.levels_completed > 0)::integer,
           coalesce(sum(m.badges_issued), 0)::integer,
           coalesce(sum(m.certificates_issued), 0)::integer,
           (select coalesce(sum(x.rolls), 0)::integer from unit_attendance as x
            where x.district_id = g.gid or x.school_id = g.gid or x.unit_id = g.gid),
           (select case when coalesce(sum(y.counted), 0) = 0 then null
                        else round(100.0 * sum(y.present) / sum(y.counted), 1) end
            from unit_attendance as y
            where y.district_id = g.gid or y.school_id = g.gid or y.unit_id = g.gid)
    from groups as g
    left join register as m
           on (p_group = 'district' and m.district_id = g.gid)
           or (p_group = 'school' and m.school_id = g.gid)
           or (p_group = 'unit' and m.unit_id = g.gid)
    group by g.gid, g.gname, g.dname, g.sname, g.sort1, g.sort2
    order by g.sort1, g.sort2;
end;
$function$;
