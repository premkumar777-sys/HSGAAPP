#!/usr/bin/env bash
# Makes one encrypted backup of the HSGA database, and of uploaded files when
# storage keys are given. Run weekly by .github/workflows/weekly-backup.yml;
# see docs/backup-and-restore.md.
#
# Usage: scripts/backup/backup.sh <output folder>
#
# Environment:
#   BACKUP_PASSPHRASE   required, at least 16 characters. Without it the
#                       backup cannot be opened: keep it in a password manager.
#   SUPABASE_DB_URL     the project's Session pooler connection string (with
#                       the database password), or
#   BACKUP_LOCAL=1      back up the local Docker database instead (testing).
#   Uploaded files (optional, all four or none):
#   STORAGE_S3_ENDPOINT, STORAGE_S3_REGION, AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY
#
# Prints nothing from the data itself. Never commit a backup into this repo.
set -euo pipefail

# On GitHub, the run's page then says where a backup failed (no data in it).
STEP="checking the settings"
WORK=""
finish() {
  local code=$?
  [ -z "$WORK" ] || rm -rf "$WORK"
  if [ "$code" -ne 0 ] && [ "${GITHUB_ACTIONS:-}" = "true" ]; then
    echo "::error::The backup failed while $STEP"
  fi
}
trap finish EXIT

OUT_DIR="${1:?usage: backup.sh <output folder>}"
: "${BACKUP_PASSPHRASE:?BACKUP_PASSPHRASE is not set}"
STEP="checking that BACKUP_PASSPHRASE has at least 16 characters"
if [ "${#BACKUP_PASSPHRASE}" -lt 16 ]; then
  echo "BACKUP_PASSPHRASE must be at least 16 characters" >&2
  exit 1
fi

if [ "${BACKUP_LOCAL:-}" = "1" ]; then
  TARGET=(--local)
else
  : "${SUPABASE_DB_URL:?SUPABASE_DB_URL is not set (or set BACKUP_LOCAL=1)}"
  TARGET=(--remote="$SUPABASE_DB_URL")
fi

# Not worth keeping, or unsafe to bring back: live sessions and one-time
# tokens, push sends in flight. Buckets are created by the migrations, and
# Supabase's other storage tables are its own (only storage.objects, the
# list of uploaded files, is ours).
EXCLUDE="auth.sessions,auth.refresh_tokens,auth.mfa_amr_claims,auth.mfa_challenges,auth.flow_state,auth.one_time_tokens"
EXCLUDE="$EXCLUDE,private.push_sends,supabase_functions.hooks"
EXCLUDE="$EXCLUDE,storage.buckets,storage.buckets_analytics,storage.buckets_vectors,storage.bucket_lifecycle_states"
EXCLUDE="$EXCLUDE,storage.iceberg_namespaces,storage.iceberg_tables,storage.lifecycle_abandoned_artifacts,storage.vector_indexes"

STAMP="$(date -u +%Y-%m-%dT%H%MZ)"
WORK="$(mktemp -d)"
mkdir -p "$WORK/backup" "$OUT_DIR"

STEP="copying the data (is BACKUP_DB_URL right?)"
echo "Dumping data..."
supabase db dump "${TARGET[@]}" --data-only --use-copy -x "$EXCLUDE" -f "$WORK/backup/data.sql" >/dev/null
STEP="copying the schema"
echo "Dumping the schema (reference only; restores use the migrations)..."
supabase db dump "${TARGET[@]}" -s public,private -f "$WORK/backup/schema.sql" >/dev/null

if [ -n "${STORAGE_S3_ENDPOINT:-}" ]; then
  : "${STORAGE_S3_REGION:?}" "${AWS_ACCESS_KEY_ID:?}" "${AWS_SECRET_ACCESS_KEY:?}"
  STEP="copying uploaded files (are BACKUP_S3_KEY_ID and BACKUP_S3_SECRET right?)"
  echo "Copying uploaded files..."
  # On its own line, so a refused key stops the backup instead of skipping the files.
  BUCKETS="$(aws s3 ls --endpoint-url "$STORAGE_S3_ENDPOINT" --region "$STORAGE_S3_REGION" | awk '{print $3}')"
  for bucket in $BUCKETS; do
    aws s3 sync "s3://$bucket" "$WORK/backup/files/$bucket" \
      --endpoint-url "$STORAGE_S3_ENDPOINT" --region "$STORAGE_S3_REGION" --only-show-errors
  done
  FILES="yes"
else
  FILES="no (storage keys not set)"
fi

STEP="packing and encrypting"
MIGRATIONS_DIR="$(cd "$(dirname "$0")/../../supabase/migrations" && pwd)"
{
  echo "HSGA Telangana backup"
  echo "created_utc=$STAMP"
  echo "source=$([ "${BACKUP_LOCAL:-}" = "1" ] && echo local || echo online)"
  echo "code_commit=$(git -C "$MIGRATIONS_DIR" rev-parse HEAD 2>/dev/null || echo unknown)"
  echo "uploaded_files=$FILES"
  echo "last_migration=$(ls "$MIGRATIONS_DIR" | grep -E '^[0-9]+_.*\.sql$' | sort | tail -1)"
} > "$WORK/backup/MANIFEST.txt"

OUT="$OUT_DIR/hsga-backup-$STAMP.tar.gz.enc"
tar -czf - -C "$WORK" backup |
  openssl enc -aes-256-cbc -pbkdf2 -iter 600000 -salt -pass env:BACKUP_PASSPHRASE -out "$OUT"
( cd "$OUT_DIR" && shasum -a 256 "$(basename "$OUT")" > "$(basename "$OUT").sha256" )

# Prove the file opens with the passphrase before calling it a backup. The
# whole list is read first: "tar | grep -q" stops tar halfway, which Linux
# reports as a failure.
STEP="checking that the new backup opens"
not_saved() { echo "The new backup does not open: not saved." >&2; rm -f "$OUT"*; exit 1; }
CONTENTS="$(openssl enc -d -aes-256-cbc -pbkdf2 -iter 600000 -pass env:BACKUP_PASSPHRASE -in "$OUT" | tar -tzf -)" || not_saved
grep -qx 'backup/data.sql' <<<"$CONTENTS" || not_saved

SIZE="$(du -h "$OUT" | cut -f1)"
# GitHub refuses files over 100 MB: split big backups; restore.sh joins them.
if [ "$(wc -c < "$OUT")" -gt 94371840 ]; then
  split -b 90m "$OUT" "$OUT.part-"
  rm "$OUT"
fi
echo "Backup written: $OUT ($SIZE)"
