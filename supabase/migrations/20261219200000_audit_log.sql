-- Audit log explorer (PRD §23).
--
-- * audit_events keeps no client grants: it is read only through the
--   functions below, which return events of organisations where the caller
--   holds audit.read at organisation level (Super Admin today).
-- * Events stay append-only: nothing here updates or deletes them.
-- * Exports are themselves audited (audit.exported, with the filters and
--   the number of rows).

create index audit_events_entity_occurred_at_idx
    on public.audit_events (entity_id, occurred_at desc);

-- ---------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------

/** Organisations whose audit log the caller may read. */
create function private.audit_organisations()
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $$
    select distinct a.organisation_id
    from public.user_assignments as a
    where a.user_id = auth.uid()
      and private.has_permission_over('audit.read', a.organisation_id, null, null, null);
$$;

revoke all on function private.audit_organisations() from public, anon, authenticated;

/** A readable name for the record an event is about (current names). */
create function private.audit_entity_label(p_entity_type text, p_entity_id uuid, p_details jsonb)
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
        when 'user_assignment' then
            (select p.display_name || ' as ' || coalesce(r.name, p_details ->> 'role_code')
             from public.profiles as p
             left join public.roles as r on r.code = p_details ->> 'role_code'
             where p.id = (p_details ->> 'user_id')::uuid)
    end;
$$;

revoke all on function private.audit_entity_label(text, uuid, jsonb) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Search, export, filter options
-- ---------------------------------------------------------------------------

/** The filtered events, newest first. Internal: callers check audit.read. */
create function private.audit_query(
    p_from date,
    p_to date,
    p_actor_user_id uuid,
    p_module text,
    p_entity_id uuid,
    p_before_at timestamptz,
    p_before_id uuid,
    p_limit integer
)
returns table (
    id uuid,
    occurred_at timestamptz,
    actor_user_id uuid,
    actor_name text,
    actor_roles text,
    action text,
    entity_type text,
    entity_id uuid,
    entity_label text,
    details jsonb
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
    from public.audit_events as e
    left join public.profiles as p on p.id = e.actor_user_id
    where e.organisation_id in (select private.audit_organisations())
      and (p_from is null or e.occurred_at >= (p_from::timestamp at time zone 'Asia/Kolkata'))
      and (p_to is null or e.occurred_at < ((p_to + 1)::timestamp at time zone 'Asia/Kolkata'))
      and (p_actor_user_id is null or e.actor_user_id = p_actor_user_id)
      and (p_module is null or split_part(e.action, '.', 1) = p_module)
      and (p_entity_id is null or e.entity_id = p_entity_id)
      and (p_before_at is null or (e.occurred_at, e.id) < (p_before_at, p_before_id))
    order by e.occurred_at desc, e.id desc
    limit p_limit;
$$;

revoke all on function private.audit_query(date, date, uuid, text, uuid, timestamptz, uuid, integer)
    from public, anon, authenticated;

create function private.check_audit_filters(p_from date, p_to date)
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
    if not exists (select 1 from private.audit_organisations()) then
        raise exception 'not allowed to read the audit log' using errcode = '42501';
    end if;
    if p_from is not null and p_to is not null and p_from > p_to then
        raise exception 'The start date must be on or before the end date.' using errcode = '22023';
    end if;
end;
$$;

revoke all on function private.check_audit_filters(date, date) from public, anon, authenticated;

/**
 * Events newest first, filtered. Dates are Indian Standard Time calendar
 * days, inclusive. p_module is the part of the action before the dot (for
 * example 'member' or 'certificate'). Page with p_before_at/p_before_id
 * (the last row of the previous page); at most 200 rows a page.
 */
create function public.search_audit_events(
    p_from date default null,
    p_to date default null,
    p_actor_user_id uuid default null,
    p_module text default null,
    p_entity_id uuid default null,
    p_before_at timestamptz default null,
    p_before_id uuid default null,
    p_limit integer default 50
)
returns table (
    id uuid,
    occurred_at timestamptz,
    actor_user_id uuid,
    actor_name text,
    actor_roles text,
    action text,
    entity_type text,
    entity_id uuid,
    entity_label text,
    details jsonb
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
    perform private.check_audit_filters(p_from, p_to);
    if (p_before_at is null) <> (p_before_id is null) then
        raise exception 'Paging needs both the time and the id of the last event.' using errcode = '22023';
    end if;
    return query
    select * from private.audit_query(p_from, p_to, p_actor_user_id, p_module, p_entity_id,
        p_before_at, p_before_id, least(greatest(coalesce(p_limit, 50), 1), 200));
end;
$$;

revoke all on function public.search_audit_events(date, date, uuid, text, uuid, timestamptz, uuid, integer)
    from public, anon;
grant execute on function public.search_audit_events(date, date, uuid, text, uuid, timestamptz, uuid, integer)
    to authenticated;

/**
 * The filtered events for a CSV file (at most 5,000, newest first). The
 * export is recorded in the audit log with the filters and the row count.
 */
create function public.export_audit_events(
    p_from date default null,
    p_to date default null,
    p_actor_user_id uuid default null,
    p_module text default null,
    p_entity_id uuid default null
)
returns setof jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
    v_rows jsonb[];
    v_org uuid;
begin
    perform private.check_audit_filters(p_from, p_to);

    select coalesce(array_agg(to_jsonb(q) order by q.occurred_at desc, q.id desc), '{}')
    into v_rows
    from private.audit_query(p_from, p_to, p_actor_user_id, p_module, p_entity_id, null, null, 5000) as q;

    for v_org in select private.audit_organisations() loop
        perform private.audit(v_org, 'audit.exported', 'audit_log', null,
            jsonb_build_object(
                'rows', cardinality(v_rows),
                'filters', jsonb_strip_nulls(jsonb_build_object(
                    'from', p_from, 'to', p_to, 'actor_user_id', p_actor_user_id,
                    'module', p_module, 'entity_id', p_entity_id))));
    end loop;

    return query select unnest(v_rows);
end;
$$;

revoke all on function public.export_audit_events(date, date, uuid, text, uuid) from public, anon;
grant execute on function public.export_audit_events(date, date, uuid, text, uuid) to authenticated;

/** Who has acted and which modules appear, for the filter lists. */
create function public.audit_filter_options()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
    if not exists (select 1 from private.audit_organisations()) then
        raise exception 'not allowed to read the audit log' using errcode = '42501';
    end if;
    return jsonb_build_object(
        'actors', coalesce((
            select jsonb_agg(jsonb_build_object('id', x.actor_user_id, 'name', x.name) order by x.name)
            from (
                select distinct e.actor_user_id, coalesce(p.display_name, 'Deleted user') as name
                from public.audit_events as e
                left join public.profiles as p on p.id = e.actor_user_id
                where e.organisation_id in (select private.audit_organisations())
                  and e.actor_user_id is not null
            ) as x), '[]'::jsonb),
        'modules', coalesce((
            select jsonb_agg(x.module order by x.module)
            from (
                select distinct split_part(e.action, '.', 1) as module
                from public.audit_events as e
                where e.organisation_id in (select private.audit_organisations())
            ) as x), '[]'::jsonb)
    );
end;
$$;

revoke all on function public.audit_filter_options() from public, anon;
grant execute on function public.audit_filter_options() to authenticated;
