-- Basic reports (PRD §21, §36).
--
-- * Report functions run as the caller (security invoker): row-level
--   security decides the scope, so a district official gets their district,
--   a scout master their unit, and the Super Admin the whole state.
-- * Exports leave out date of birth and guardian/emergency contacts.
-- * log_report_export records each CSV export in the audit log. It is the
--   web portal's record of what was exported; the data itself is limited by
--   the same row-level security as every other read.

-- ---------------------------------------------------------------------------
-- 1. Member register
-- ---------------------------------------------------------------------------

/**
 * One row per member in scope: placement, status, training to date, and
 * attendance between p_from and p_to (present / (present + absent)).
 */
create function public.report_member_register(p_from date, p_to date)
returns table (
    member_id uuid,
    member_code text,
    full_name text,
    gender text,
    class_name text,
    section text,
    status text,
    joined_on date,
    valid_until date,
    district_id uuid,
    district_name text,
    school_id uuid,
    school_name text,
    unit_id uuid,
    unit_name text,
    wing text,
    levels_completed integer,
    highest_level text,
    badges_issued integer,
    certificates_issued integer,
    present integer,
    absent integer,
    on_leave integer,
    attendance_percentage numeric
)
language sql
stable
security invoker
set search_path = ''
as $$
    with mandatory as (
        select q.id, q.level_id, q.requires_approval, l.organisation_id, l.name as level_name, l.sequence
        from public.training_requirements as q
        join public.training_levels as l on l.id = q.level_id
        where q.active and q.mandatory and l.active
    ),
    member_levels as (
        select m.id as member_id, r.level_id, r.level_name, r.sequence,
               bool_and(coalesce(
                   p.status = 'approved' or (not r.requires_approval and p.status = 'verified'),
                   false)) as complete
        from public.members as m
        join mandatory as r on r.organisation_id = m.organisation_id
        left join public.member_requirement_progress as p
               on p.member_id = m.id and p.requirement_id = r.id
        group by m.id, r.level_id, r.level_name, r.sequence
    ),
    training as (
        select ml.member_id,
               count(*) filter (where ml.complete)::integer as levels_completed,
               (array_agg(ml.level_name order by ml.sequence desc) filter (where ml.complete))[1] as highest_level
        from member_levels as ml
        group by ml.member_id
    ),
    attendance as (
        select r.member_id,
               count(*) filter (where r.status = 'present')::integer as present,
               count(*) filter (where r.status = 'absent')::integer as absent,
               count(*) filter (where r.status = 'leave')::integer as on_leave
        from public.attendance_records as r
        join public.attendance_sessions as s on s.id = r.session_id
        where s.session_date between p_from and p_to
        group by r.member_id
    )
    select m.id, m.member_code, m.full_name, m.gender, m.class_name, m.section, m.status,
           m.joined_on, m.valid_until,
           d.id, d.name, s.id, s.name, u.id, u.name, u.wing,
           coalesce(t.levels_completed, 0), t.highest_level,
           (select count(*)::integer from public.member_badges as b
            where b.member_id = m.id and b.status = 'issued'),
           (select count(*)::integer from public.certificates as c
            where c.member_id = m.id and c.status = 'issued'),
           coalesce(a.present, 0), coalesce(a.absent, 0), coalesce(a.on_leave, 0),
           case when coalesce(a.present, 0) + coalesce(a.absent, 0) = 0 then null
                else round(100.0 * a.present / (a.present + a.absent), 1) end
    from public.members as m
    join public.districts as d on d.id = m.district_id
    join public.schools as s on s.id = m.school_id
    join public.units as u on u.id = m.unit_id
    left join training as t on t.member_id = m.id
    left join attendance as a on a.member_id = m.id
    order by d.name, s.name, u.name, m.full_name, m.member_code;
$$;

-- ---------------------------------------------------------------------------
-- 2. Summary by district, school or unit
-- ---------------------------------------------------------------------------

/**
 * Totals per district, school or unit in the caller's scope. Attendance
 * and rolls count p_from–p_to; members, training, badges and
 * certificates are to date.
 */
create function public.report_summary(p_group text, p_from date, p_to date)
returns table (
    group_id uuid,
    group_name text,
    district_name text,
    school_name text,
    schools_approved integer,
    schools_pending integer,
    units integer,
    members_active integer,
    scouts integer,
    guides integer,
    members_with_level integer,
    badges_issued integer,
    certificates_issued integer,
    rolls_taken integer,
    attendance_percentage numeric
)
language plpgsql
stable
security invoker
set search_path = ''
as $$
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
    sessions as (
        select s.id, s.district_id, s.school_id, s.unit_id
        from public.attendance_sessions as s
        where s.session_date between p_from and p_to
    ),
    records as (
        select x.district_id, x.school_id, x.unit_id, r.status
        from sessions as x join public.attendance_records as r on r.session_id = x.id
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
           (select count(*)::integer from sessions as x
            where x.district_id = g.gid or x.school_id = g.gid or x.unit_id = g.gid),
           (select case when count(*) filter (where y.status in ('present', 'absent')) = 0 then null
                        else round(100.0 * count(*) filter (where y.status = 'present')
                                   / count(*) filter (where y.status in ('present', 'absent')), 1) end
            from records as y
            where y.district_id = g.gid or y.school_id = g.gid or y.unit_id = g.gid)
    from groups as g
    left join register as m
           on (p_group = 'district' and m.district_id = g.gid)
           or (p_group = 'school' and m.school_id = g.gid)
           or (p_group = 'unit' and m.unit_id = g.gid)
    group by g.gid, g.gname, g.dname, g.sname, g.sort1, g.sort2
    order by g.sort1, g.sort2;
end;
$$;

-- ---------------------------------------------------------------------------
-- 3. Badge register
-- ---------------------------------------------------------------------------

/** Issued badges in scope, newest first. */
create function public.report_badge_register()
returns table (
    member_badge_id uuid,
    member_id uuid,
    member_code text,
    full_name text,
    unit_name text,
    school_name text,
    district_name text,
    badge_name text,
    badge_number text,
    issued_on date,
    examiner_name text
)
language sql
stable
security invoker
set search_path = ''
as $$
    select mb.id, m.id, m.member_code, m.full_name, u.name, s.name, d.name,
           b.name, mb.badge_number, mb.issued_on, mb.examiner_name
    from public.member_badges as mb
    join public.members as m on m.id = mb.member_id
    join public.badges as b on b.id = mb.badge_id
    join public.units as u on u.id = m.unit_id
    join public.schools as s on s.id = m.school_id
    join public.districts as d on d.id = m.district_id
    where mb.status = 'issued'
    order by mb.issued_on desc nulls last, m.full_name;
$$;

-- ---------------------------------------------------------------------------
-- 4. Export record
-- ---------------------------------------------------------------------------

/** Record a report export in the audit log of the caller's organisation(s). */
create function public.log_report_export(p_report text, p_filters jsonb, p_rows integer)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
    v_org uuid;
begin
    if not private.is_active_user() then
        raise exception 'not allowed' using errcode = '42501';
    end if;
    if p_report is null or p_report not in (
        'summary', 'members', 'attendance_members', 'attendance_sessions', 'badges', 'certificates'
    ) then
        raise exception 'Unknown report.' using errcode = '22023';
    end if;
    if p_rows is null or p_rows < 0 or p_rows > 100000 then
        raise exception 'Invalid row count.' using errcode = '22023';
    end if;
    if p_filters is not null and jsonb_typeof(p_filters) <> 'object' then
        raise exception 'Invalid filters.' using errcode = '22023';
    end if;

    for v_org in
        select distinct a.organisation_id from public.user_assignments as a where a.user_id = auth.uid()
    loop
        perform private.audit(v_org, 'report.exported', 'report', null,
            jsonb_build_object('report', p_report, 'rows', p_rows,
                               'filters', coalesce(p_filters, '{}'::jsonb)));
    end loop;
end;
$$;

-- ---------------------------------------------------------------------------
-- 5. Grants
-- ---------------------------------------------------------------------------

revoke all on function public.report_member_register(date, date) from public, anon;
revoke all on function public.report_summary(text, date, date) from public, anon;
revoke all on function public.report_badge_register() from public, anon;
revoke all on function public.log_report_export(text, jsonb, integer) from public, anon;

grant execute on function public.report_member_register(date, date) to authenticated;
grant execute on function public.report_summary(text, date, date) to authenticated;
grant execute on function public.report_badge_register() to authenticated;
grant execute on function public.log_report_export(text, jsonb, integer) to authenticated;
