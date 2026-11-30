#!/usr/bin/env bash
# Proves a dump restores: loads it into a scratch database, compares every
# table's row count with the live one, and drops the scratch database.
#
#   DATABASE_URL=postgres://… scripts/backup/db-verify-backup.sh [dump]
#
# Without an argument it takes the newest dump in $BACKUP_DIR. The scratch
# database is created on the same server unless VERIFY_DATABASE_URL names
# another; either way the role needs CREATEDB there.
#
# Counts drift while the live database takes writes, so a difference is
# reported, not failed on. A restore error or a missing table fails.

source "$(dirname "$0")/lib.sh"
require_database_url

BACKUP_DIR="${BACKUP_DIR:-./backups}"
file="${1:-$(ls -t "$BACKUP_DIR"/fleeterp-*.dump 2>/dev/null | head -n 1)}"
[[ -f "$file" ]] || die "no dump to verify in ${BACKUP_DIR}"

server="${VERIFY_DATABASE_URL:-$DATABASE_URL}"
scratch="fleeterp_verify_$(date -u +%Y%m%d%H%M%S)"
scratch_url="$(with_database "$server" "$scratch")"
admin_url="$(with_database "$server" postgres)"

cleanup() {
  pg psql --quiet "$admin_url" -c "drop database if exists \"${scratch}\"" >/dev/null
}
trap cleanup EXIT

# Exact counts in one round trip: query_to_xml runs a query per table from
# inside a single statement.
count_rows() {
  pg psql --quiet --no-align --tuples-only --field-separator=' ' "$1" <<'SQL'
select table_schema || '.' || table_name,
       (xpath('/row/c/text()',
              query_to_xml(format('select count(*) as c from %I.%I',
                                  table_schema, table_name),
                           false, true, '')))[1]::text
from information_schema.tables
where table_type = 'BASE TABLE'
  and table_schema not in ('pg_catalog', 'information_schema')
order by 1;
SQL
}

echo "Restoring $(basename "$file") into ${scratch}…"
pg psql --quiet "$admin_url" -c "create database \"${scratch}\"" >/dev/null
pg pg_restore --no-owner --no-privileges --exit-on-error \
  --dbname "$scratch_url" <"$file"

live="$(count_rows "$DATABASE_URL")"
restored="$(count_rows "$scratch_url")"

missing=0
differing=0
while read -r table live_count; do
  restored_count="$(awk -v t="$table" '$1 == t { print $2 }' <<<"$restored")"
  if [[ -z "$restored_count" ]]; then
    missing=$((missing + 1))
    restored_count=MISSING
  fi
  if [[ "$live_count" != "$restored_count" ]]; then
    ((differing++ == 0)) && printf '%-48s %12s %12s\n' table live restored
    printf '%-48s %12s %12s\n' "$table" "$live_count" "$restored_count"
  fi
done <<<"$live"

tables="$(wc -l <<<"$restored" | tr -d ' ')"
if ((differing == 0)); then
  echo "${tables} tables restored; every row count matches the live database."
else
  echo "${tables} tables restored; ${differing} differ from the live database (writes since the dump?)."
fi
((missing == 0)) || die "${missing} live tables are missing from the dump"
echo "OK: $(basename "$file") restores."
