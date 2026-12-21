#!/usr/bin/env bash
# LOCAL DEVELOPMENT ONLY: fills the local database with a full-size,
# entirely fictional year of HSGA Telangana activity, to check that the
# portal and the app stay fast at the PRD's 1,000-1,500 members.
#
# Run after the normal test data:
#
#   supabase db reset
#   DEV_TEST_PASSWORD=... supabase/scripts/seed-dev-test-data.sh
#   supabase/scripts/seed-scale-test-data.sh
#
# Adds (all names are "Scale ..." placeholders, no real people or schools):
#   27 more districts (33 in all), 60 approved schools with a scout troop and
#   a guide company each, a leader account per unit and an official per
#   district (they cannot sign in: no password), 1,500 members (30 of them
#   in the demo Scout Troop 1, so the test scout master sees a full unit),
#   a year of weekly attendance, training progress, badges, certificates,
#   camps and events with registrations and roll calls, document records,
#   notifications and the audit history all that would leave.
#
# Uploaded files are not created: opening a scale document's file fails.
# Never run this against a remote project.
set -euo pipefail
cd "$(dirname "$0")/../.."

eval "$(supabase status -o env 2>/dev/null | grep -E '^API_URL=')"
case "${API_URL:-}" in
  http://127.0.0.1:*|http://localhost:*) ;;
  *) echo "Refusing: API_URL is not local (${API_URL:-not running})." >&2; exit 1 ;;
esac
DB="$(docker ps --format '{{.Names}}' | grep '^supabase_db_' | head -1)"
sql() { docker exec -i "$DB" psql -v ON_ERROR_STOP=1 -qtAU postgres -d postgres "$@"; }

if [ "$(sql -c "select count(*) from auth.users where email = 'scoutmaster.hyd@example.test'")" != "1" ]; then
  echo "Run supabase/scripts/seed-dev-test-data.sh first." >&2; exit 1
fi
if [ "$(sql -c "select count(*) from public.districts where code like 'SC%'")" != "0" ]; then
  echo "Scale data is already loaded. Reset first: supabase db reset" >&2; exit 1
fi

echo "Loading a year of fictional data (about a minute)..."
time sql <<'SQL'
begin;
select setseed(0.42);

create temp table cfg as
select 'a0000000-0000-0000-0000-000000000001'::uuid as org,
       'a3000000-0000-0000-0000-000000000001'::uuid as demo_troop,
       (select id from auth.users where email = 'superadmin@example.test') as admin,
       (select id from auth.users where email = 'state.official@example.test') as state_off,
       (now() at time zone 'Asia/Kolkata')::date as today;

-- Places --------------------------------------------------------------------
insert into public.districts (organisation_id, name, code)
select org, 'Scale District ' || lpad(i::text, 2, '0'), 'SC' || lpad(i::text, 2, '0')
from cfg, generate_series(1, 27) i;

create temp table d as
select id, row_number() over (order by code) as n from public.districts;

insert into public.schools (organisation_id, district_id, name, code, status, hsgauid, approved_at, approved_by,
                            latitude, longitude, attendance_radius_m, mandal, pin_code)
select c.org, d.id, 'Scale School ' || lpad(i::text, 3, '0'), 'SS' || lpad(i::text, 3, '0'), 'approved',
       'HSGA-TG-S-' || lpad(nextval('private.hsgauid_seq')::text, 6, '0'), c.today - 400, c.admin,
       17.0 + random(), 78.0 + random(), 150, 'Scale Mandal', '500001'
from cfg c, generate_series(1, 60) i
join d on d.n = 1 + (i - 1) % 33;

insert into public.units (organisation_id, district_id, school_id, name, code, wing)
select s.organisation_id, s.district_id, s.id, w.label, s.code || '-' || w.suffix, w.wing
from public.schools s,
     (values ('Scout Troop', 'T', 'scouts'), ('Guide Company', 'G', 'guides')) w(label, suffix, wing)
where s.code like 'SS%';

create temp table u as
select id, organisation_id, district_id, school_id, wing, row_number() over (order by code) as n
from public.units where code like 'SS%';

-- Leaders: one per unit, one district official per scale district. No
-- password, so they cannot sign in.
insert into auth.users (id, instance_id, aud, role, email, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
select gen_random_uuid(), '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
       'leader' || lpad(u.n::text, 3, '0') || '@scale.example.test', '{}', '{}', now() - interval '400 days', now()
from u;
insert into auth.users (id, instance_id, aud, role, email, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
select gen_random_uuid(), '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
       'official' || lpad(d.n::text, 2, '0') || '@scale.example.test', '{}', '{}', now() - interval '400 days', now()
from d join public.districts x on x.id = d.id where x.code like 'SC%';

create temp table leader as
select au.id as user_id, u.*
from u join auth.users au on au.email = 'leader' || lpad(u.n::text, 3, '0') || '@scale.example.test';
update public.profiles p set display_name = 'Scale Leader ' || l.n from leader l where p.id = l.user_id;
insert into public.user_assignments (user_id, role_id, organisation_id, district_id, school_id, unit_id)
select l.user_id, r.id, l.organisation_id, l.district_id, l.school_id, l.id
from leader l join public.roles r on r.code = case l.wing when 'scouts' then 'scout_master' else 'guide_captain' end;

create temp table official as
select au.id as user_id, d.id as district_id
from d join auth.users au on au.email = 'official' || lpad(d.n::text, 2, '0') || '@scale.example.test';
update public.profiles p set display_name = 'Scale Official' from official o where p.id = o.user_id;
insert into public.user_assignments (user_id, role_id, organisation_id, district_id)
select o.user_id, r.id, c.org, o.district_id from official o, cfg c join public.roles r on r.code = 'district_official';

-- Members: 1,470 across the scale units, 30 more in the demo troop ---------
create temp table m_slot as
select i, case when i <= 30 then (select demo_troop from cfg)
               else (select id from u where n = 1 + (i - 31) % 120) end as unit_id
from generate_series(1, 1500) i;

insert into public.members (organisation_id, district_id, school_id, unit_id, member_code, full_name, gender,
                            date_of_birth, class_name, section, academic_year, joined_on, status,
                            consent_given_by, consent_recorded_at, consent_recorded_by, created_at, created_by)
select x.organisation_id, x.district_id, x.school_id, x.id,
       'HSGA-TG-M-' || lpad(nextval('private.member_code_seq')::text, 6, '0'),
       'Scale ' || case when x.wing = 'guides' then 'Guide ' else 'Scout ' end || s.i,
       case when x.wing = 'guides' then 'female' else 'male' end,
       date '2010-01-01' + (random() * 1800)::int, (6 + s.i % 5)::text, chr(65 + s.i % 3), '2026-27',
       c.today - 365 - (random() * 300)::int, case when s.i % 40 = 0 then 'inactive' else 'active' end,
       'guardian', now() - interval '370 days', c.admin, now() - interval '370 days', c.admin
from m_slot s join public.units x on x.id = s.unit_id, cfg c;

create temp table mem as
select id, unit_id, school_id, district_id, organisation_id, row_number() over (order by member_code) as n
from public.members where full_name like 'Scale %';

insert into public.member_contacts (member_id, guardian_name, guardian_relationship, guardian_phone)
select id, 'Scale Guardian', 'Parent', '90000' || lpad(n::text, 5, '0') from mem;

-- Attendance: every unit meets weekly for a year (school terms only) --------
create temp table att_unit as
select id, organisation_id, district_id, school_id from u
union all
select id, organisation_id, district_id, school_id from public.units where id = (select demo_troop from cfg);

insert into public.attendance_sessions (organisation_id, district_id, school_id, unit_id, session_date, title,
                                        submitted_by, submitted_by_name, submitted_at, latitude, longitude,
                                        accuracy_m, geofence_radius_m, distance_m, geofence_result)
select a.organisation_id, a.district_id, a.school_id, a.id, c.today - 7 * w, 'Weekly meeting',
       coalesce(l.user_id, (select id from auth.users where email = 'scoutmaster.hyd@example.test')),
       'Scale Leader', (c.today - 7 * w)::timestamp + time '16:30', 17.4, 78.4, 12, 150,
       (random() * 80)::int, case when random() < 0.03 then 'outside' else 'inside' end
from att_unit a left join leader l on l.id = a.id, cfg c, generate_series(0, 51) w
where extract(month from c.today - 7 * w) not in (5);  -- summer holidays

insert into public.attendance_records (session_id, member_id, status)
select s.id, m.id, case when r < 0.82 then 'present' when r < 0.95 then 'absent' else 'leave' end
from public.attendance_sessions s
join public.members m on m.unit_id = s.unit_id and m.joined_on <= s.session_date
cross join lateral (select random() + 0 * s.distance_m as r) x
where s.title = 'Weekly meeting' and m.full_name like 'Scale %';

insert into public.attendance_exceptions (organisation_id, district_id, school_id, unit_id, session_id,
                                          attempted_by, attempted_by_name, attempted_at, session_date, reason,
                                          blocked, latitude, longitude, accuracy_m, distance_m, geofence_radius_m)
select organisation_id, district_id, school_id, unit_id, id, submitted_by, 'Scale Leader', submitted_at,
       session_date, 'outside_geofence', false, latitude, longitude, accuracy_m, 400, 150
from public.attendance_sessions where geofence_result = 'outside';

-- Training, badges, certificates -------------------------------------------
insert into public.member_requirement_progress (member_id, requirement_id, status, completed_on, assessor_name,
                                                score, submitted_by_name, submitted_at, verified_by_name,
                                                verified_at, approved_by_name, approved_at)
select m.id, r.id, st, c.today - (random() * 300)::int, 'Scale Examiner', 60 + (random() * 40)::int,
       'Scale Leader', now() - interval '200 days',
       case when st in ('verified', 'approved') then 'Scale Official' end,
       case when st in ('verified', 'approved') then now() - interval '150 days' end,
       case when st = 'approved' then 'Scale State' end,
       case when st = 'approved' then now() - interval '120 days' end
from mem m cross join public.training_requirements r, cfg c,
     lateral (select case when m.n % 7 = 0 then 'submitted' when m.n % 3 = 0 then 'verified'
                          else case when r.requires_approval then 'approved' else 'verified' end end as st) s
where m.n % 10 <> 0;

insert into public.member_badges (member_id, badge_id, status, result, assessed_on, examiner_name,
                                  submitted_by_name, submitted_at, issued_by_name, issued_at, issued_on, badge_number)
select m.id, b.id, case when issued then 'issued' else 'submitted' end, 'pass', c.today - 100, 'Scale Examiner',
       'Scale Leader', now() - interval '100 days',
       case when issued then 'Scale Official' end, case when issued then now() - interval '90 days' end,
       case when issued then c.today - 90 end,
       case when issued then 'HSGA-TG-B-' || lpad(nextval('private.badge_number_seq')::text, 6, '0') end
from mem m cross join lateral (select * from public.badges b where b.organisation_id = m.organisation_id
                               order by b.code offset m.n % 15 limit 2) b, cfg c,
     lateral (select m.n % 4 <> 0 as issued) i;

insert into public.certificates (organisation_id, member_id, level_id, status, completion_date,
                                 recommended_by_name, recommended_at, verified_by_name, verified_at,
                                 approved_by_name, approved_at, certificate_number, verification_token, issued_on,
                                 snapshot)
select m.organisation_id, m.id, l.id, st, c.today - 120, 'Scale Leader', now() - interval '110 days',
       case when st in ('verified', 'issued') then 'Scale Official' end,
       case when st in ('verified', 'issued') then now() - interval '100 days' end,
       case when st = 'issued' then 'Scale State' end, case when st = 'issued' then now() - interval '90 days' end,
       case when st = 'issued' then 'HSGA-TG-C-' || lpad(nextval('private.certificate_number_seq')::text, 6, '0') end,
       case when st = 'issued' then encode(extensions.gen_random_bytes(16), 'hex') end,
       case when st = 'issued' then c.today - 90 end,
       case when st = 'issued' then jsonb_build_object('member_name', 'Scale member', 'level', l.code) end
from mem m join public.training_levels l on l.code = 'PRAVESHIKA', cfg c,
     lateral (select case when m.n % 5 = 0 then 'recommended' when m.n % 5 = 1 then 'verified' else 'issued' end
              as st) s
where m.n % 3 = 0;

-- Camps and events: about 10 a month, district and state level -------------
insert into public.events (organisation_id, event_code, title, kind, level, district_id, open_to, status, venue,
                           latitude, longitude, radius_m, starts_on, ends_on, capacity, created_by, created_at,
                           submitted_at, decided_by, decided_at)
select c.org, 'EVT-' || extract(year from c.today - 3 * i) || '-' || lpad(nextval('private.event_number_seq')::text, 4, '0'),
       'Scale ' || k.kind || ' ' || i, k.kind, case when i % 10 = 0 then 'state' else 'district' end,
       case when i % 10 = 0 then null else (select id from d where n = 1 + i % 33) end, 'all',
       case when c.today - 3 * i + 2 < c.today then 'completed' else 'approved' end, 'Scale Campsite',
       17.4, 78.4, 300, c.today - 3 * i, c.today - 3 * i + 2, 200, c.admin, now() - (3 * i + 30) * interval '1 day',
       now() - (3 * i + 25) * interval '1 day', c.state_off, now() - (3 * i + 20) * interval '1 day'
from cfg c, generate_series(1, 120) i,
     lateral (select (array['camp', 'rally', 'hike', 'training_camp', 'competition', 'service'])[1 + i % 6] as kind) k;

create temp table ev as
select e.id, e.district_id, e.starts_on, e.ends_on, row_number() over (order by e.event_code) as n
from public.events e where e.title like 'Scale %';

insert into public.event_registrations (event_id, member_id, unit_id, registered_by, registered_at)
select e.id, m.id, m.unit_id, c.admin, now() - interval '40 days'
from ev e join mem m on (e.district_id is null and m.n % 12 = e.n % 12) or m.district_id = e.district_id, cfg c
where m.n % 2 = e.n % 2;

insert into public.event_roll_calls (event_id, roll_date, submitted_by, submitted_at, taken_at, geofence_result,
                                     blocked, radius_m, distance_m, latitude, longitude, accuracy_m)
select e.id, day, c.admin, day::timestamp + time '09:30', day::timestamp + time '09:15', 'inside', false, 300, 20,
       17.4, 78.4, 10
from ev e, cfg c, generate_series(e.starts_on, least(e.ends_on, c.today - 1), interval '1 day') g(day);

insert into public.event_attendance (event_id, member_id, attendance_date, status, roll_call_id)
select rc.event_id, r.member_id, rc.roll_date, case when random() < 0.9 then 'present' else 'absent' end, rc.id
from public.event_roll_calls rc join public.event_registrations r on r.event_id = rc.event_id
where rc.event_id in (select id from ev);

-- Document records (no files) ---------------------------------------------
insert into public.documents (organisation_id, owner_type, member_id, type_code, title, issue_date, expiry_date,
                              sensitive, status, created_by, created_at)
select m.organisation_id, 'member', m.id, t.code, t.name, c.today - 200,
       case when t.expiry_required then c.today + (m.n % 400)::int - 60 end, t.sensitive, 'active', c.admin,
       now() - interval '200 days'
from mem m cross join public.document_types t, cfg c
where t.applies_to = 'member' and t.code in ('member_guardian_consent', 'member_medical_fitness');

insert into public.documents (organisation_id, owner_type, school_id, type_code, title, issue_date, expiry_date,
                              sensitive, status, created_by, created_at)
select s.organisation_id, 'school', s.id, t.code, t.name, c.today - 300,
       case when t.expiry_required then c.today + 200 end, t.sensitive, 'active', c.admin, now() - interval '300 days'
from public.schools s cross join public.document_types t, cfg c
where s.code like 'SS%' and t.applies_to = 'school' and t.code <> 'school_other';

insert into public.document_versions (document_id, version_no, storage_path, file_name, mime_type, size_bytes,
                                      title, issue_date, expiry_date, status, uploaded_by, created_at, completed_at)
select id, 1, 'scale/' || id || '.pdf', 'scale.pdf', 'application/pdf', 250000, title, issue_date, expiry_date,
       'ready', created_by, created_at, created_at
from public.documents where created_by = (select admin from cfg) and current_version_id is null and title is not null
  and id not in (select document_id from public.document_versions);
update public.documents d set current_version_id = v.id
from public.document_versions v where v.document_id = d.id and d.current_version_id is null;

-- Notifications and the audit history a year like this leaves -------------
insert into public.notifications (organisation_id, user_id, kind, title, body, link, created_at, read_at)
select c.org, x.user_id, k.kind, 'Scale notification', 'Fictional notification for the scale test.', '/notifications',
       now() - (i % 365) * interval '1 day', case when i % 5 <> 0 then now() end
from cfg c,
     (select user_id, row_number() over () as rn from public.user_assignments) x,
     generate_series(1, 60) i,
     lateral (select (array['event', 'attendance_exception', 'document_expiry', 'security_alert'])[1 + i % 4] as kind) k;

insert into public.audit_events (actor_user_id, organisation_id, action, entity_type, entity_id, occurred_at, details)
select coalesce(l.user_id, c.admin), c.org, 'attendance.submitted', 'attendance_session', s.id, s.submitted_at,
       jsonb_build_object('unit_id', s.unit_id, 'session_date', s.session_date)
from public.attendance_sessions s left join leader l on l.id = s.unit_id, cfg c;
insert into public.audit_events (actor_user_id, organisation_id, action, entity_type, entity_id, occurred_at, details)
select c.admin, c.org, 'member.created', 'member', m.id, now() - interval '370 days',
       jsonb_build_object('unit_id', m.unit_id)
from mem m, cfg c;
insert into public.audit_events (actor_user_id, organisation_id, action, entity_type, entity_id, occurred_at, details)
select x.user_id, c.org, 'auth.signed_in', 'user', x.user_id, now() - (i % 365) * interval '1 day' - (i % 24) * interval '1 hour',
       '{}'::jsonb
from cfg c, (select distinct user_id from public.user_assignments) x, generate_series(1, 150) i;

commit;
SQL
# Fresh planner statistics for the tables just filled.
sql -c "select 'analyze ' || schemaname || '.' || tablename || ';' from pg_tables where schemaname in ('public', 'private', 'auth')" |
  sql >/dev/null

sql <<'SQL'
select rpad(t, 26) || lpad(to_char(n, 'FM999,999,999'), 10)
from (values
  ('districts', (select count(*) from public.districts)),
  ('schools', (select count(*) from public.schools)),
  ('units', (select count(*) from public.units)),
  ('members', (select count(*) from public.members)),
  ('staff accounts', (select count(distinct user_id) from public.user_assignments)),
  ('attendance sessions', (select count(*) from public.attendance_sessions)),
  ('attendance marks', (select count(*) from public.attendance_records)),
  ('attendance exceptions', (select count(*) from public.attendance_exceptions)),
  ('training progress', (select count(*) from public.member_requirement_progress)),
  ('badges', (select count(*) from public.member_badges)),
  ('certificates', (select count(*) from public.certificates)),
  ('events', (select count(*) from public.events)),
  ('event registrations', (select count(*) from public.event_registrations)),
  ('event roll marks', (select count(*) from public.event_attendance)),
  ('documents', (select count(*) from public.documents)),
  ('notifications', (select count(*) from public.notifications)),
  ('audit entries', (select count(*) from public.audit_events)),
  ('database size (MB)', (select pg_database_size('postgres') / 1048576))
) v(t, n);
SQL
