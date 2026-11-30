#!/usr/bin/env bash
# Dumps the database to $BACKUP_DIR and prunes dumps older than
# $BACKUP_KEEP_DAYS. Custom format: compressed, and pg_restore can pick single
# tables out of it.
#
#   DATABASE_URL=postgres://… scripts/backup/db-backup.sh
#
# A dump on the same machine as the database is not a backup. Copy $BACKUP_DIR
# somewhere else afterwards (stack/07-tooling-and-ci.md#backups).

source "$(dirname "$0")/lib.sh"
require_database_url

BACKUP_DIR="${BACKUP_DIR:-./backups}"
BACKUP_KEEP_DAYS="${BACKUP_KEEP_DAYS:-14}"
mkdir -p "$BACKUP_DIR"

stamp="$(date -u +%Y%m%dT%H%M%SZ)"
file="${BACKUP_DIR}/fleeterp-$(database_name "$DATABASE_URL")-${stamp}.dump"

echo "Dumping $(database_name "$DATABASE_URL") on $(database_host "$DATABASE_URL")…"

# Written under another name and renamed when complete, so a dump cut short by
# a full disk or a lost connection is never mistaken for a good one.
trap 'rm -f "${file}.partial"' EXIT
pg pg_dump --format=custom --no-owner --no-privileges "$DATABASE_URL" \
  >"${file}.partial"

# A dump pg_restore cannot list is a dump it cannot restore.
pg pg_restore --list <"${file}.partial" >/dev/null ||
  die "pg_restore cannot read ${file}.partial"

mv "${file}.partial" "$file"
(cd "$BACKUP_DIR" && shasum -a 256 "$(basename "$file")" >"$(basename "$file").sha256")

echo "Wrote $file ($(du -h "$file" | cut -f1))"

find "$BACKUP_DIR" -name 'fleeterp-*.dump*' -mtime "+${BACKUP_KEEP_DAYS}" -print -delete |
  sed 's/^/Pruned /'
