#!/usr/bin/env bash
# LOCAL DEVELOPMENT ONLY: test logins and fictional data for trying the web
# portal and the mobile app. Refuses any non-local API URL.
#
# Run after `supabase db reset` (which loads supabase/seed.sql):
#
#   supabase/scripts/seed-dev-test-data.sh
#
# Creates:
#   - Super Admin superadmin@example.test   (password in supabase/.dev-admin.local)
#   - scoutmaster.hyd@example.test, coordinator.hyd@example.test,
#     district.hyd@example.test, state.official@example.test
#     (passwords in supabase/.dev-test-users.local)
#   - a location for Demo Government High School A, four fictional members,
#     some training progress and badges, a member ready for a certificate,
#     and an approved camp running from today with two members registered.
#
# Passwords are random. To use one password for every test login instead
# (10+ characters, local testing only):
#
#   DEV_TEST_PASSWORD=<password> supabase/scripts/seed-dev-test-data.sh
#
# Both password files are git-ignored. Never run this against a remote project.
set -euo pipefail
cd "$(dirname "$0")/../.."

if [ -n "${DEV_TEST_PASSWORD:-}" ] && [ "${#DEV_TEST_PASSWORD}" -lt 10 ]; then
  echo "DEV_TEST_PASSWORD must be at least 10 characters" >&2; exit 1
fi

eval "$(supabase status -o env 2>/dev/null | grep -E '^(API_URL|SECRET_KEY)=')"
case "${API_URL:-}" in
  http://127.0.0.1:*|http://localhost:*) ;;
  *) echo "Refusing: API_URL is not local (${API_URL:-not running}). Start it with: supabase start" >&2; exit 1 ;;
esac
DB="$(docker ps --format '{{.Names}}' | grep '^supabase_db_' | head -1)"
sql() { docker exec -i "$DB" psql -v ON_ERROR_STOP=1 -qtAU postgres -d postgres "$@"; }

if [ "$(sql -c "select count(*) from auth.users where email like '%@example.test'")" != "0" ]; then
  echo "Test users already exist. Reset first (this deletes all local data): supabase db reset" >&2
  exit 1
fi

supabase/scripts/create-dev-admin.sh superadmin@example.test "Local Super Admin" >/dev/null

OUT=supabase/.dev-test-users.local
: > "$OUT"; chmod 600 "$OUT"
ORG=a0000000-0000-0000-0000-000000000001       # from supabase/seed.sql
HYD=a1000000-0000-0000-0000-000000000001       # Hyderabad district
SCHOOL=a2000000-0000-0000-0000-000000000001    # Demo Government High School A
TROOP=a3000000-0000-0000-0000-000000000001     # its Scout Troop 1
COMPANY=a3000000-0000-0000-0000-000000000002   # its Guide Company 1

# email, name, role, district, school, unit, prefix in the password file
mkuser() {
  local pw="${DEV_TEST_PASSWORD:-$(openssl rand -base64 18 | tr -d '/+=' | head -c 20)}"
  local json uid
  json="$(curl -sf "$API_URL/auth/v1/admin/users" -H "apikey: $SECRET_KEY" -H "Authorization: Bearer $SECRET_KEY" \
    -H "Content-Type: application/json" -d "$(printf '{"email":"%s","password":"%s","email_confirm":true}' "$1" "$pw")")"
  uid="$(printf '%s' "$json" | sed -E 's/.*"id":"([0-9a-f-]{36})".*/\1/' | head -c 36)"
  sql -v uid="$uid" -v name="$2" -v role="$3" -v org="$ORG" -v district="$4" -v school="$5" -v unit="$6" <<'SQL'
update public.profiles set display_name = :'name' where id = :'uid';
insert into public.user_assignments (user_id, role_id, organisation_id, district_id, school_id, unit_id)
select :'uid', r.id, :'org', nullif(:'district', '')::uuid, nullif(:'school', '')::uuid, nullif(:'unit', '')::uuid
from public.roles r where r.code = :'role';
SQL
  printf '%s_EMAIL=%s\n%s_PASSWORD=%s\n' "$7" "$1" "$7" "$pw" >> "$OUT"
}
mkuser scoutmaster.hyd@example.test "Test Scout Master" scout_master "$HYD" "$SCHOOL" "$TROOP" SCOUT_MASTER
mkuser coordinator.hyd@example.test "Test School Coordinator" school_coordinator "$HYD" "$SCHOOL" "" COORDINATOR
mkuser district.hyd@example.test "Test District Official" district_official "$HYD" "" "" DISTRICT
# A state official's role covers the whole organisation, not one district.
mkuser state.official@example.test "Test State Official" state_official "" "" "" STATE

uid_of() { sql -c "select id from auth.users where email = '$1'"; }
ADMIN="$(uid_of superadmin@example.test)"
SM="$(uid_of scoutmaster.hyd@example.test)"
CO="$(uid_of coordinator.hyd@example.test)"
DO="$(uid_of district.hyd@example.test)"
SO="$(uid_of state.official@example.test)"

# Runs SQL from stdin as a signed-in user, through the same functions the apps use.
as_user() {
  { printf "begin;\nselect set_config('request.jwt.claim.sub', '%s', true), set_config('request.jwt.claims', json_build_object('sub', '%s', 'role', 'authenticated')::text, true);\nset local role authenticated;\n" "$1" "$1"
    cat
    printf "commit;\n"; } | sql -v org="$ORG" -v hyd="$HYD" -v troop="$TROOP" -v company="$COMPANY" -v sm="$SM" -v co="$CO" >/dev/null
}

# Fictional location for the demo school (not a real school's position).
sql -c "update public.schools set latitude = 17.400000, longitude = 78.480000, attendance_radius_m = 100
        where id = '$SCHOOL'"

# Members (all fictional).
as_user "$ADMIN" <<'SQL'
select public.create_member(:'troop',
  jsonb_build_object('full_name', n, 'gender', 'male', 'date_of_birth', '2013-06-01', 'class_name', '7', 'section', 'A'),
  '{"guardian_name":"Test Guardian","guardian_phone":"9000000000"}'::jsonb, true)
from unnest(array['Test Scout Arun', 'Test Scout Bala', 'Test Scout Chandu']) as n;
select public.create_member(:'company',
  jsonb_build_object('full_name', 'Test Guide Divya', 'gender', 'female', 'date_of_birth', '2013-03-01'),
  '{"guardian_name":"Test Guardian","guardian_phone":"9000000001"}'::jsonb, true);
SQL

# Training: the scout master records some progress and badge results.
as_user "$SM" <<'SQL'
select public.record_training_progress(m.id, r.id, jsonb_build_object(
         'status', 'submitted', 'completed_on', current_date - 3, 'assessor_name', 'Test Examiner', 'score', 80))
from public.members m, public.training_requirements r
where m.full_name in ('Test Scout Arun', 'Test Scout Bala') and r.title in ('Demo: promise, law and motto', 'Demo: basic first aid');
select public.record_training_progress(m.id, r.id, '{"status": "in_training"}')
from public.members m, public.training_requirements r
where m.full_name = 'Test Scout Arun' and r.title = 'Demo: four basic knots';
select public.record_badge_assessment(m.id, b.id, jsonb_build_object(
         'assessed_on', current_date - 1, 'examiner_name', 'Test Examiner', 'result', 'pass', 'evidence_note', 'Demo evidence'))
from public.members m, public.badges b
where m.full_name = 'Test Scout Arun' and b.code in ('COOK', 'CYCLIST') and b.organisation_id = m.organisation_id;
SQL

# Certificates: Test Scout Chandu has completed Praveshika (as if verified and
# approved by the district and state), so a certificate can be recommended.
sql <<'SQL'
insert into public.member_requirement_progress (member_id, requirement_id, status, completed_on,
                                                 verified_by_name, approved_by_name)
select m.id, r.id, case when r.requires_approval then 'approved' else 'verified' end, current_date - 10,
       'Test District Official', case when r.requires_approval then 'Test State Official' end
from public.members m, public.training_requirements r
join public.training_levels l on l.id = r.level_id
where m.full_name = 'Test Scout Chandu' and l.code = 'PRAVESHIKA' and r.mandatory;
SQL

# Camps and events: planned by the district, approved by the state, two
# members registered by their scout master. Runs from today for three days,
# so the camp roll can be taken.
as_user "$DO" <<'SQL'
select public.save_event(null, jsonb_build_object(
  'organisation_id', :'org', 'title', 'Hyderabad Winter Camp', 'kind', 'camp', 'level', 'district',
  'district_id', :'hyd', 'venue', 'Fictional Campsite, Hyderabad', 'latitude', 17.4, 'longitude', 78.48,
  'radius_m', 300, 'starts_on', (now() at time zone 'Asia/Kolkata')::date,
  'ends_on', (now() at time zone 'Asia/Kolkata')::date + 2, 'capacity', 40,
  'requirements', 'Full uniform, water bottle, torch', 'head_user_id', :'sm'));
SQL
EVENT="$(sql -c "select id from public.events where title = 'Hyderabad Winter Camp'")"
as_user "$DO" <<SQL
select public.save_event_schedule_item('$EVENT', null, (now() at time zone 'Asia/Kolkata')::date, '09:00', '09:30', 'Flag ceremony', null);
select public.save_event_schedule_item('$EVENT', null, (now() at time zone 'Asia/Kolkata')::date, '10:00', '12:00', 'Pioneering', 'Lashings and a trestle');
select public.set_event_staff('$EVENT', :'co', 'First aid');
select public.submit_event('$EVENT');
SQL
as_user "$SO" <<SQL
select public.decide_event('$EVENT', true, null);
SQL
as_user "$SM" <<SQL
select public.register_event_members('$EVENT', array(
  select id from public.members where full_name in ('Test Scout Arun', 'Test Scout Bala')));
SQL

echo "Local test data ready. Passwords: supabase/.dev-admin.local and supabase/.dev-test-users.local"
