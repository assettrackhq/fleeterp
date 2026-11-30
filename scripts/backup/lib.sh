# Shared by the backup scripts; sourced, not run.
#
# The API image is distroless and carries no Postgres client, and the server
# is Postgres 17 while a workstation's client is often older — pg_dump refuses
# to dump a newer server. So the client runs from the same image the database
# does, unless a local one is new enough.

set -euo pipefail

PG_MAJOR="${PG_MAJOR:-17}"
PG_IMAGE="${PG_IMAGE:-postgres:${PG_MAJOR}-alpine}"

die() {
  echo "error: $*" >&2
  exit 1
}

require_database_url() {
  [[ -n "${DATABASE_URL:-}" ]] || die "DATABASE_URL is not set"
}

# `local` when the client on PATH is at least the server's major version,
# `docker` otherwise. PG_CLIENT=local|docker overrides the guess.
pg_client() {
  if [[ -n "${PG_CLIENT:-}" ]]; then
    echo "$PG_CLIENT"
    return
  fi

  if command -v pg_dump >/dev/null 2>&1; then
    local major
    major="$(pg_dump --version | sed -E 's/[^0-9]*([0-9]+).*/\1/')"
    if ((major >= PG_MAJOR)); then
      echo local
      return
    fi
  fi

  command -v docker >/dev/null 2>&1 ||
    die "need pg_dump ${PG_MAJOR}+ on PATH, or docker to run ${PG_IMAGE}"
  echo docker
}

# Runs a Postgres client tool (pg_dump, pg_restore, psql). Standard input and
# output pass through, so a dump streams to a file on the host either way.
pg() {
  local tool="$1"
  shift

  if [[ "$(pg_client)" == local ]]; then
    "$tool" "$@"
  else
    # Host networking, so `localhost` in DATABASE_URL means the same thing
    # inside the container as outside it. PG_DOCKER_NETWORK joins a Compose
    # network instead, for a database that publishes no port
    # (docker/compose.yaml: PG_DOCKER_NETWORK=fleeterp-server, host `postgres`).
    docker run --rm -i --network "${PG_DOCKER_NETWORK:-host}" "$PG_IMAGE" "$tool" "$@"
  fi
}

# postgres://user:pass@host:5432/db?x=y → the same URL naming another database.
with_database() {
  local url="$1" name="$2"
  local base="${url%%\?*}" query=""
  [[ "$url" == *\?* ]] && query="?${url#*\?}"
  echo "${base%/*}/${name}${query}"
}

# The database name out of a URL, for messages and confirmations.
database_name() {
  local base="${1%%\?*}"
  echo "${base##*/}"
}

# user:pass@host:port → host:port, so a password never reaches the terminal.
database_host() {
  local rest="${1#*://}"
  rest="${rest%%/*}"
  echo "${rest##*@}"
}
