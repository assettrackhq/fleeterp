#!/usr/bin/env bash
# Restores a dump made by db-backup.sh over the database at DATABASE_URL.
#
#   DATABASE_URL=postgres://… scripts/backup/db-restore.sh backups/fleeterp-….dump
#
# Every table in the dump is dropped and recreated, in one transaction: a
# failed restore leaves the database as it was. Stop the api and the worker
# first, so nothing writes between the restore and the restart.
#
# Asks for the database's name before it starts; `--yes` skips the question,
# for a script that has already asked.

source "$(dirname "$0")/lib.sh"
require_database_url

file="${1:-}"
[[ -f "$file" ]] || die "usage: $0 <dump file> [--yes]"

if [[ -f "${file}.sha256" ]]; then
  (cd "$(dirname "$file")" && shasum -a 256 --check --status "$(basename "$file").sha256") ||
    die "${file} does not match its checksum"
fi

target="$(database_name "$DATABASE_URL")"

if [[ "${2:-}" != --yes ]]; then
  echo "This replaces every table in \"${target}\" on $(database_host "$DATABASE_URL")"
  echo "with the contents of $(basename "$file")."
  read -r -p "Type the database name to continue: " answer
  [[ "$answer" == "$target" ]] || die "not confirmed"
fi

pg pg_restore --clean --if-exists --no-owner --no-privileges \
  --single-transaction --exit-on-error --dbname "$DATABASE_URL" <"$file"

echo "Restored $(basename "$file") into ${target}."
