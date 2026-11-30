#!/usr/bin/env bash
# Archives uploaded files when STORAGE_DRIVER=local. The database holds the
# attachment rows and the storage holds their bytes, so the two are backed up
# on the same schedule; a restore of one without the other leaves broken links.
#
#   STORAGE_LOCAL_PATH=/data/storage scripts/backup/storage-backup.sh
#
# With STORAGE_DRIVER=s3 there is nothing to archive here: turn on versioning
# (and replication, for a second region) on the bucket instead.

source "$(dirname "$0")/lib.sh"

if [[ "${STORAGE_DRIVER:-local}" == s3 ]]; then
  echo "STORAGE_DRIVER=s3: back the bucket up with versioning and replication; nothing to do here."
  exit 0
fi

STORAGE_LOCAL_PATH="${STORAGE_LOCAL_PATH:-./apps/api/.storage}"
BACKUP_DIR="${BACKUP_DIR:-./backups}"
BACKUP_KEEP_DAYS="${BACKUP_KEEP_DAYS:-14}"
[[ -d "$STORAGE_LOCAL_PATH" ]] || die "no storage directory at ${STORAGE_LOCAL_PATH}"
mkdir -p "$BACKUP_DIR"

file="${BACKUP_DIR}/fleeterp-storage-$(date -u +%Y%m%dT%H%M%SZ).tar.gz"
trap 'rm -f "${file}.partial"' EXIT
tar -czf "${file}.partial" -C "$STORAGE_LOCAL_PATH" .
mv "${file}.partial" "$file"
echo "Wrote $file ($(du -h "$file" | cut -f1))"

find "$BACKUP_DIR" -name 'fleeterp-storage-*.tar.gz' -mtime "+${BACKUP_KEEP_DAYS}" -print -delete |
  sed 's/^/Pruned /'
