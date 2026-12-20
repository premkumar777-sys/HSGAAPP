-- Global search and member history (PRD §32).
--
-- global_search finds schools, units, members, leaders and certificates.
-- Every result is checked against the caller's permissions over that
-- record, the same rules as the pages it links to.
--
-- member_history is one timeline for a member: joining, transfers, status
-- changes, attendance by academic year, training progress, badges,
-- certificates and documents. Each kind of entry needs the permission that
-- its own page needs.

-- ---------------------------------------------------------------------------
-- 1. Search
-- ---------------------------------------------------------------------------

/**
 * Up to p_limit results of each kind (at most 10) for a text of 2 to 80
 * characters, matched anywhere in names and codes. Codes that match exactly
 * or from the start come first.
 */
create function public.global_search(p_query text, p_limit integer default 6)
returns table (kind text, id uuid, title text, subtitle text, target_id uuid)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
    v_query text := btrim(coalesce(p_query, ''));
    v_like text;
    v_upper text;
    v_limit integer := least(greatest(coalesce(p_limit, 6), 1), 10);
begin
    if not private.is_active_user() then
        raise exception 'Not allowed' using errcode = '42501';
    end if;
    if char_length(v_query) < 2 then
        return;
    end if;
    v_query := left(v_query, 80);
    v_upper := upper(v_query);
    -- Typed % and _ are matched as themselves.
    v_like := '%' || replace(replace(replace(v_query, '\', '\\'), '%', '\%'), '_', '\_') || '%';

    return query
    select 'school'::text, s.id, s.name,
           concat_ws(' · ', s.hsgauid, d.name, case when s.status <> 'active' then initcap(s.status) end),
           s.id
    from public.schools as s
    join public.districts as d on d.id = s.district_id
    where (s.name ilike v_like or s.hsgauid ilike v_like or s.udise_code ilike v_like or s.code ilike v_like)
      and private.has_permission('schools.read', s.organisation_id, s.district_id, s.id)
    order by (upper(s.hsgauid) = v_upper or upper(s.udise_code) = v_upper) desc,
             (s.name ilike v_query || '%') desc, s.name
    limit v_limit;

    return query
    select 'unit'::text, u.id, u.name, concat_ws(' · ', s.name, d.name), u.school_id
    from public.units as u
    join public.schools as s on s.id = u.school_id
    join public.districts as d on d.id = u.district_id
    where (u.name ilike v_like or u.code ilike v_like)
      and private.has_permission('units.read', u.organisation_id, u.district_id, u.school_id, u.id)
    order by (u.name ilike v_query || '%') desc, u.name, s.name
    limit v_limit;

    return query
    select 'member'::text, m.id, m.full_name,
           concat_ws(' · ', m.member_code, u.name, s.name, case when m.status <> 'active' then 'Inactive' end),
           m.id
    from public.members as m
    join public.units as u on u.id = m.unit_id
    join public.schools as s on s.id = m.school_id
    where (m.full_name ilike v_like or m.member_code ilike v_like)
      and ((m.user_id = auth.uid())
           or private.has_permission_over('members.read', m.organisation_id, m.district_id, m.school_id, m.unit_id))
    order by (upper(m.member_code) = v_upper) desc, (m.full_name ilike v_query || '%') desc,
             (m.status = 'active') desc, m.full_name
    limit v_limit;

    -- Leaders (not members) whose assignment falls in the caller's area:
    -- those who manage users there, or read its members.
    return query
    select 'leader'::text, p.id, coalesce(nullif(p.display_name, ''), 'Unnamed user'),
           concat_ws(' · ', string_agg(distinct r.name, ', '),
                     string_agg(distinct coalesce(un.name || ', ' || sc.name, sc.name, di.name), '; ')),
           (array_agg(a.school_id order by a.school_id nulls last))[1]
    from public.user_assignments as a
    join public.roles as r on r.id = a.role_id
    join public.profiles as p on p.id = a.user_id
    join auth.users as au on au.id = a.user_id
    left join public.units as un on un.id = a.unit_id
    left join public.schools as sc on sc.id = a.school_id
    left join public.districts as di on di.id = a.district_id
    where r.code <> 'member'
      and au.deleted_at is null
      and (au.banned_until is null or au.banned_until < now())
      and p.display_name ilike v_like
      and (private.has_permission_over('users.manage', a.organisation_id, a.district_id, a.school_id, a.unit_id)
           or (a.district_id is not null
               and private.has_permission_over('members.read', a.organisation_id, a.district_id, a.school_id, a.unit_id)))
    group by p.id, p.display_name
    order by (p.display_name ilike v_query || '%') desc, 3
    limit v_limit;

    return query
    select 'certificate'::text, c.id, c.certificate_number,
           concat_ws(' · ', m.full_name, l.name, case when c.status = 'revoked' then 'Revoked' end),
           c.member_id
    from public.certificates as c
    join public.members as m on m.id = c.member_id
    join public.training_levels as l on l.id = c.level_id
    where c.certificate_number is not null
      and upper(c.certificate_number) like '%' || replace(replace(replace(v_upper, '\', '\\'), '%', '\%'), '_', '\_') || '%'
      and private.can_see_member(c.member_id, 'certificates.read')
    order by (upper(c.certificate_number) = v_upper) desc, c.certificate_number
    limit v_limit;
end;
$$;

revoke all on function public.global_search(text, integer) from public, anon;
grant execute on function public.global_search(text, integer) to authenticated;

-- Name search over a few thousand rows is fast without extra indexes; codes
-- are looked up case-insensitively.
create index if not exists members_member_code_upper_idx on public.members (upper(member_code));
create index if not exists certificates_number_upper_idx on public.certificates (upper(certificate_number));

-- ---------------------------------------------------------------------------
-- 2. Member history
-- ---------------------------------------------------------------------------

/** Unit and school name for a history line; null when the unit is gone. */
create function private.unit_place(p_unit_id uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
    select u.name || ', ' || s.name
    from public.units as u join public.schools as s on s.id = u.school_id
    where u.id = p_unit_id;
$$;

revoke all on function private.unit_place(uuid) from public, anon, authenticated;

/**
 * The member's timeline, newest first. Needs members.read over the member
 * (or being the member); attendance, training, certificates and documents
 * appear only with the permission their own pages need.
 */
create function public.member_history(p_member_id uuid)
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

revoke all on function public.member_history(uuid) from public, anon;
grant execute on function public.member_history(uuid) to authenticated;
