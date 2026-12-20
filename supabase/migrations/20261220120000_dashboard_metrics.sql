-- Dashboard numbers (PRD §36) for the web dashboard and the mobile home.
--
-- One call returns every number for the caller's own area, or for one unit
-- (the mobile home). Each group of numbers needs the permission its own
-- page needs; without it the group is null, not zero. Every row is checked
-- against the caller's assignments, the same rules as the pages.

/** Whether the caller holds the permission anywhere (for showing a group of numbers). */
create function private.has_any_permission(p_permission_code text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
    select private.is_active_user() and exists (
        select 1
        from public.user_assignments as a
        join public.role_permissions as rp on rp.role_id = a.role_id
        join public.permissions as p on p.id = rp.permission_id
        where a.user_id = auth.uid() and p.code = p_permission_code
    );
$$;

revoke all on function private.has_any_permission(text) from public, anon;
grant execute on function private.has_any_permission(text) to authenticated;

create function public.dashboard_metrics(p_unit_id uuid default null)
returns table (
    members_active integer,
    scouts integer,
    guides integer,
    units_with_members integer,
    rolls_today integer,
    units_without_roll_7_days integer,
    rolls_this_month integer,
    flagged_rolls_this_month integer,
    attendance_percentage_this_month numeric,
    training_waiting integer,
    training_rework integer,
    badges_waiting integer,
    documents_expiring integer,
    documents_expired integer
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
    v_today date := (now() at time zone 'Asia/Kolkata')::date;
    v_month_start date := date_trunc('month', (now() at time zone 'Asia/Kolkata'))::date;
begin
    if not private.is_active_user() then
        raise exception 'Not allowed' using errcode = '42501';
    end if;

    return query
    with my_members as (
        -- Active members the caller may read, with their unit's section.
        select m.id, m.organisation_id, m.district_id, m.school_id, m.unit_id, u.wing
        from public.members as m
        join public.units as u on u.id = m.unit_id
        where m.status = 'active'
          and (p_unit_id is null or m.unit_id = p_unit_id)
          and private.has_permission_over('members.read', m.organisation_id, m.district_id, m.school_id, m.unit_id)
    ),
    member_counts as (
        select count(*)::integer as active,
               count(*) filter (where wing = 'scouts')::integer as scouts,
               count(*) filter (where wing = 'guides')::integer as guides
        from my_members
    ),
    -- Units with active members, where the caller can read attendance.
    roll_units as (
        select u.id
        from public.units as u
        where (p_unit_id is null or u.id = p_unit_id)
          and exists (select 1 from public.members as m where m.unit_id = u.id and m.status = 'active')
          and private.has_permission_over('attendance.read', u.organisation_id, u.district_id, u.school_id, u.id)
    ),
    my_sessions as (
        select s.id, s.unit_id, s.session_date, s.geofence_result, s.location_mocked
        from public.attendance_sessions as s
        where s.session_date >= least(v_month_start, v_today - 6)
          and (p_unit_id is null or s.unit_id = p_unit_id)
          and private.has_permission_over('attendance.read', s.organisation_id, s.district_id, s.school_id, s.unit_id)
    ),
    attendance as (
        select
            (select count(distinct ms.unit_id) from my_sessions as ms
             where ms.session_date = v_today and ms.unit_id in (select id from roll_units))::integer as today,
            (select count(*) from roll_units as ru
             where not exists (select 1 from my_sessions as ms
                               where ms.unit_id = ru.id and ms.session_date > v_today - 7))::integer as missing,
            (select count(*) from my_sessions as ms where ms.session_date >= v_month_start)::integer as month_rolls,
            (select count(*) from my_sessions as ms
             where ms.session_date >= v_month_start
               and (ms.geofence_result in ('outside', 'no_location') or ms.location_mocked))::integer as flagged,
            (select case when count(*) filter (where r.status in ('present', 'absent')) = 0 then null
                         else round(100.0 * count(*) filter (where r.status = 'present')
                                    / count(*) filter (where r.status in ('present', 'absent')), 1) end
             from public.attendance_records as r
             join my_sessions as ms on ms.id = r.session_id
             where ms.session_date >= v_month_start) as percentage
    ),
    training as (
        select
            (select count(*) from public.member_requirement_progress as p
             join public.members as m on m.id = p.member_id
             where p.status in ('submitted', 'verified') and m.status = 'active'
               and (p_unit_id is null or m.unit_id = p_unit_id)
               and private.has_permission_over('training.read', m.organisation_id, m.district_id, m.school_id, m.unit_id)
            )::integer as waiting,
            (select count(*) from public.member_requirement_progress as p
             join public.members as m on m.id = p.member_id
             where p.status = 'rework' and m.status = 'active'
               and (p_unit_id is null or m.unit_id = p_unit_id)
               and private.has_permission_over('training.read', m.organisation_id, m.district_id, m.school_id, m.unit_id)
            )::integer as rework,
            (select count(*) from public.member_badges as b
             join public.members as m on m.id = b.member_id
             where b.status in ('submitted', 'verified') and m.status = 'active'
               and (p_unit_id is null or m.unit_id = p_unit_id)
               and private.has_permission_over('training.read', m.organisation_id, m.district_id, m.school_id, m.unit_id)
            )::integer as badges
    ),
    docs as (
        select
            count(*) filter (where d.expiry_date >= v_today)::integer as expiring,
            count(*) filter (where d.expiry_date < v_today)::integer as expired
        from public.documents as d
        left join public.members as m on m.id = d.member_id
        where d.status = 'active'
          and d.expiry_date is not null
          and d.expiry_date <= v_today + 30
          and (p_unit_id is null or m.unit_id = p_unit_id
               or (d.owner_type = 'leader' and d.leader_user_id = auth.uid()))
          and private.can_on_document_owner('documents.read', d.owner_type,
                coalesce(d.school_id, d.member_id, d.leader_user_id))
    )
    select
        case when private.has_any_permission('members.read') then mc.active end,
        case when private.has_any_permission('members.read') then mc.scouts end,
        case when private.has_any_permission('members.read') then mc.guides end,
        case when private.has_any_permission('attendance.read') then (select count(*)::integer from roll_units) end,
        case when private.has_any_permission('attendance.read') then a.today end,
        case when private.has_any_permission('attendance.read') then a.missing end,
        case when private.has_any_permission('attendance.read') then a.month_rolls end,
        case when private.has_any_permission('attendance.read') then a.flagged end,
        case when private.has_any_permission('attendance.read') then a.percentage end,
        case when private.has_any_permission('training.read') then t.waiting end,
        case when private.has_any_permission('training.read') then t.rework end,
        case when private.has_any_permission('training.read') then t.badges end,
        case when private.has_any_permission('documents.read') then dc.expiring end,
        case when private.has_any_permission('documents.read') then dc.expired end
    from member_counts as mc, attendance as a, training as t, docs as dc;
end;
$$;

revoke all on function public.dashboard_metrics(uuid) from public, anon;
grant execute on function public.dashboard_metrics(uuid) to authenticated;
