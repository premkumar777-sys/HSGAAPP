#!/usr/bin/env bash
# Restores an encrypted HSGA backup into an EMPTY database whose schema was
# already built from the migrations (see docs/backup-and-restore.md).
#
# Usage:
#   scripts/backup/restore.sh <backup file> --local        # local Docker database
#   scripts/backup/restore.sh <backup file> <database URL>  # a new online project
#
# Environment: BACKUP_PASSPHRASE (the one the backup was made with).
# Uploaded files: copy back separately with the commands in the guide.
#
# Refuses a database that already has user accounts, so it can never
# overwrite a project in use.
set -euo pipefail

FILE="${1:?usage: restore.sh <backup file> (--local | <database URL>)}"
DEST="${2:?usage: restore.sh <backup file> (--local | <database URL>)}"
: "${BACKUP_PASSPHRASE:?BACKUP_PASSPHRASE is not set}"


if [ "$DEST" = "--local" ]; then
  DB="$(docker ps --format '{{.Names}}' | grep '^supabase_db_' | head -1)"
  [ -n "$DB" ] || { echo "The local Supabase is not running." >&2; exit 1; }
  psql_run() { docker exec -i "$DB" psql -X -q -v ON_ERROR_STOP=1 -U postgres -d postgres "$@"; }
else
  psql_run() { docker run --rm -i postgres:17 psql -X -q -v ON_ERROR_STOP=1 "$DEST" "$@"; }
fi

WORK="$(mktemp -d)"
trap 'rm -rf "$WORK"' EXIT

# Big backups are stored in parts (.part-aa, .part-ab, ...): join them.
if [ ! -f "$FILE" ] && ls "$FILE".part-* >/dev/null 2>&1; then
  cat "$FILE".part-* > "$WORK/joined.enc"
  cp "$FILE.sha256" "$WORK/joined.enc.sha256" 2>/dev/null &&
    sed -i.bak "s|  .*|  joined.enc|" "$WORK/joined.enc.sha256"
  FILE="$WORK/joined.enc"
fi
[ -f "$FILE" ] || { echo "No backup file at $FILE" >&2; exit 1; }

if [ -f "$FILE.sha256" ]; then
  ( cd "$(dirname "$FILE")" && shasum -a 256 -c "$(basename "$FILE").sha256" >/dev/null ) ||
    { echo "The backup file does not match its checksum: it is damaged." >&2; exit 1; }
else
  echo "No checksum file next to the backup: skipping the damage check."
fi

openssl enc -d -aes-256-cbc -pbkdf2 -iter 600000 -pass env:BACKUP_PASSPHRASE -in "$FILE" |
  tar -xzf - -C "$WORK" ||
  { echo "Could not open the backup: wrong passphrase or damaged file." >&2; exit 1; }

echo "Backup details:"
sed 's/^/  /' "$WORK/backup/MANIFEST.txt"

USERS="$(psql_run -At -c 'select count(*) from auth.users')"
if [ "$USERS" != "0" ]; then
  echo "Refusing: this database already has $USERS user accounts. Restore only into an empty project." >&2
  exit 1
fi
LAST="$(psql_run -At -c 'select max(version) from supabase_migrations.schema_migrations' 2>/dev/null || true)"
echo "Target database's last migration: ${LAST:-none}"

echo "Restoring data (one transaction: all or nothing)..."
{
  echo "begin;"
  echo "set session_replication_role = replica;"
  # Migrations fill the reference tables (roles, permissions, ...); the
  # backup brings them back exactly as they were.
  cat <<'SQL'
do $$
declare t record;
begin
    for t in select schemaname, tablename from pg_tables where schemaname in ('public', 'private') loop
        execute format('truncate table %I.%I cascade', t.schemaname, t.tablename);
    end loop;
end
$$;
SQL
  cat "$WORK/backup/data.sql"
  echo "commit;"
} | psql_run >/dev/null

psql_run -At -c "select 'Restored: ' || (select count(*) from auth.users) || ' user accounts, '
                 || (select count(*) from public.members) || ' members, '
                 || (select count(*) from public.audit_events) || ' audit entries.'"
if [ -d "$WORK/backup/files" ]; then
  echo "The backup also has uploaded files: copy them back with the steps in docs/backup-and-restore.md."
  echo "(They are in the backup under backup/files/<bucket>.)"
fi
