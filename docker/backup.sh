#!/usr/bin/env bash
# Backups for the stack in docker/compose.yaml. Wraps scripts/backup/, which do
# the work (checksums, pruning, single-transaction restore), and points them at
# the Compose network, since the database publishes no port.
#
#   docker/backup.sh backup                  database dump + uploaded files
#   docker/backup.sh verify [dump]           restore into a scratch db, compare row counts
#   docker/backup.sh restore <dump>          replace the database (stop api and worker first)
#   docker/backup.sh restore-files <tar.gz>  replace the uploaded files
#
# Writes to docker/backups unless BACKUP_DIR says otherwise; BACKUP_KEEP_DAYS
# (14) prunes. Copy the directory off this host afterwards. Runbook:
# docker/README.md.

set -euo pipefail

here="$(cd "$(dirname "$0")" && pwd)"
scripts="${here}/../scripts/backup"
source "${scripts}/lib.sh"

# Read two keys rather than sourcing the file: .env is configuration, not a
# script.
setting() {
  sed -n "s/^$1=//p" "${here}/.env" | tail -n 1
}

[[ -f "${here}/.env" ]] || die "no ${here}/.env; see docker/README.md"
password="$(setting POSTGRES_PASSWORD)"
[[ -n "$password" ]] || die "POSTGRES_PASSWORD is empty in ${here}/.env"

export DATABASE_URL="postgres://fleeterp:${password}@postgres:5432/fleeterp"
export PG_CLIENT=docker
export PG_DOCKER_NETWORK=fleeterp-server
export BACKUP_DIR="${BACKUP_DIR:-${here}/backups}"
export BACKUP_KEEP_DAYS="${BACKUP_KEEP_DAYS:-14}"
storage_volume=fleeterp-server-storage
storage_driver="$(setting STORAGE_DRIVER)"

# The volume belongs to root on the host, so the archive is made in a
# container that mounts it. The Postgres image is already pulled and has tar.
backup_files() {
  if [[ "${storage_driver:-local}" == s3 ]]; then
    echo "STORAGE_DRIVER=s3: turn on bucket versioning; no files to archive here."
    return
  fi
  local name
  name="fleeterp-storage-$(date -u +%Y%m%dT%H%M%SZ).tar.gz"
  docker run --rm -v "${storage_volume}:/data:ro" -v "${BACKUP_DIR}:/backup" \
    "$PG_IMAGE" sh -c "tar -czf /backup/${name}.partial -C /data . && mv /backup/${name}.partial /backup/${name}"
  echo "Wrote ${BACKUP_DIR}/${name}"
  find "$BACKUP_DIR" -name 'fleeterp-storage-*.tar.gz' -mtime "+${BACKUP_KEEP_DAYS}" -print -delete |
    sed 's/^/Pruned /'
}

restore_files() {
  local file="$1"
  [[ -f "$file" ]] || die "usage: $0 restore-files <fleeterp-storage-….tar.gz>"
  local dir
  dir="$(cd "$(dirname "$file")" && pwd)"
  read -r -p "This replaces every uploaded file with $(basename "$file"). Type 'restore' to continue: " answer
  [[ "$answer" == restore ]] || die "not confirmed"
  # 65532 is the distroless `nonroot` user the API runs as.
  docker run --rm -v "${storage_volume}:/data" -v "${dir}:/backup:ro" "$PG_IMAGE" \
    sh -c "find /data -mindepth 1 -delete && tar -xzf /backup/$(basename "$file") -C /data && chown -R 65532:65532 /data"
  echo "Restored $(basename "$file") into ${storage_volume}."
}

mkdir -p "$BACKUP_DIR"

case "${1:-}" in
backup)
  "${scripts}/db-backup.sh"
  backup_files
  ;;
verify) "${scripts}/db-verify-backup.sh" "${@:2}" ;;
restore) "${scripts}/db-restore.sh" "${@:2}" ;;
restore-files) restore_files "${2:-}" ;;
*) die "usage: $0 backup | verify [dump] | restore <dump> | restore-files <tar.gz>" ;;
esac
