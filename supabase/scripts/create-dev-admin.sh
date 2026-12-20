#!/usr/bin/env bash
# LOCAL DEVELOPMENT ONLY: creates a Super Admin login in the local Supabase
# stack so the web portal can be tested. Refuses any non-local API URL.
#
# Usage: supabase/scripts/create-dev-admin.sh <email> [display name]
# A random password is generated and written to supabase/.dev-admin.local
# (git-ignored); set DEV_TEST_PASSWORD (10+ characters) to choose one.
# Never use this against a remote project.
set -euo pipefail

EMAIL="${1:?usage: create-dev-admin.sh <email> [display name]}"
NAME="${2:-Local Super Admin}"
ORG_ID="a0000000-0000-0000-0000-000000000001"   # from supabase/seed.sql

eval "$(supabase status -o env 2>/dev/null | grep -E '^(API_URL|SECRET_KEY)=')"
case "$API_URL" in
  http://127.0.0.1:*|http://localhost:*) ;;
  *) echo "Refusing: API_URL is not local ($API_URL)" >&2; exit 1 ;;
esac

PASSWORD="${DEV_TEST_PASSWORD:-$(openssl rand -base64 18 | tr -d '/+=' | cut -c1-20)}"
if [ "${#PASSWORD}" -lt 10 ]; then
  echo "DEV_TEST_PASSWORD must be at least 10 characters" >&2; exit 1
fi

USER_JSON="$(curl -sf "$API_URL/auth/v1/admin/users" \
  -H "apikey: $SECRET_KEY" -H "Authorization: Bearer $SECRET_KEY" \
  -H "Content-Type: application/json" \
  -d "$(printf '{"email":"%s","password":"%s","email_confirm":true}' "$EMAIL" "$PASSWORD")")"
USER_ID="$(printf '%s' "$USER_JSON" | sed -E 's/.*"id":"([0-9a-f-]{36})".*/\1/' | head -c 36)"

DB="$(docker ps --format '{{.Names}}' | grep '^supabase_db_' | head -1)"
docker exec -i "$DB" psql -v ON_ERROR_STOP=1 -qU postgres -d postgres \
  -v uid="$USER_ID" -v org="$ORG_ID" -v name="$NAME" <<'SQL'
update public.profiles set display_name = :'name' where id = :'uid';
insert into public.user_assignments (user_id, role_id, organisation_id)
select :'uid', id, :'org' from public.roles where code = 'super_admin';
SQL

OUT="$(dirname "$0")/../.dev-admin.local"
printf 'email=%s\npassword=%s\n' "$EMAIL" "$PASSWORD" > "$OUT"
chmod 600 "$OUT"
echo "Created local Super Admin $EMAIL. Password saved to supabase/.dev-admin.local"
