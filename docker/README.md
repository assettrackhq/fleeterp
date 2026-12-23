# Self-hosting FleetERP with Docker

This folder runs FleetERP on a single server with Docker Compose. The
containers are Postgres 17, Redis 8, the API, the background worker and the
web client. HTTPS through Caddy is optional. Everything is built from this
checkout, and there are no external services to sign up for.

- [Requirements](#requirements)
- [Install](#install)
- [Create the first administrator](#create-the-first-administrator)
- [Put it on HTTPS](#put-it-on-https)
- [Upgrade](#upgrade)
- [Back up](#back-up)
- [Restore](#restore)
- [Operate](#operate)
- [Troubleshooting](#troubleshooting)
- [Uninstall](#uninstall)

## What runs

| Service    | Image                              | What it does                                                                 |
| ---------- | ---------------------------------- | ---------------------------------------------------------------------------- |
| `postgres` | `postgres:17-alpine`               | The database. Volume `fleeterp-server-postgres`.                             |
| `redis`    | `redis:8-alpine`                   | The job queues (BullMQ). Volume `fleeterp-server-redis`.                     |
| `migrate`  | `fleeterp-api:local`               | Applies pending database migrations, then exits. Runs on every `up`.         |
| `api`      | `fleeterp-api:local`               | The HTTP API. Uploaded files go to volume `fleeterp-server-storage`.         |
| `worker`   | `fleeterp-api:local`               | Billing runs, mail and PDF rendering. Run exactly one.                       |
| `web`      | `fleeterp-web:local`               | nginx with the web client. Forwards `/api`, `/rpc`, `/files`, `/print` to `api`. |
| `caddy`    | `caddy:2-alpine`                   | Optional, profile `https`: TLS certificates from Let's Encrypt.              |

Only `web` publishes a port, and by default only on `127.0.0.1:8080`. The
database and Redis are reachable only from the other containers.

The browser calls `/api`, `/rpc`, `/files` and `/print` on its own origin, and
the web container's mounted `api-proxy.conf` forwards them to `api`. No API
hostname is compiled into the web application, so the same web image can serve
multiple domains without a rebuild. `APP_URL` still configures API sessions and
the web page's absolute social-image URL; rebuild after changing that metadata.
A standalone `docker run` or another orchestrator must mount `api-proxy.conf` at
`/etc/nginx/fleeterp.d/api-proxy.conf` and provide the `api:3000` upstream.

The api image is distroless: it holds Node and the bundled code, with no shell
and no package manager, and it runs as a non-root user.

## Requirements

- Linux with Docker Engine 24+ and the Compose plugin (`docker compose version`).
  Docker Desktop and OrbStack also work for a trial on a laptop.
- 2 GB of RAM and 10 GB of disk for a small company. The first build needs
  about 4 GB of RAM.
- For HTTPS: a domain whose DNS points at the server, with ports 80 and 443
  open.

## Install

```bash
git clone https://github.com/assettrackhq/fleeterp.git
cd fleeterp/docker
cp .env.example .env
```

Generate the three secrets:

```bash
for k in POSTGRES_PASSWORD BETTER_AUTH_SECRET CREDENTIALS_ENCRYPTION_KEY; do sed -i.bak "s|^$k=.*|$k=$(openssl rand -hex 32)|" .env; done; rm .env.bak
```

Set `APP_URL` in `.env` to the address people will type, for example
`https://erp.example.com`. For a trial on your own machine leave it at
`http://localhost:8080`.

Then build and start the stack:

```bash
docker compose up -d --build
```

The first build takes a few minutes. `docker compose ps` should show
`migrate` exited with code 0, and `api`, `worker` and `web` as `healthy` or
running. Open `APP_URL`; you will see the sign-in page.

Keep a copy of `.env` somewhere safe, away from the server.
`CREDENTIALS_ENCRYPTION_KEY` decrypts the SMTP passwords stored in the
database, and a restored backup is of little use without it.

## Create the first administrator

FleetERP has no public sign-up. The first user is created from the command
line, together with the workspace:

```bash
docker compose run --rm \
  -e ADMIN_EMAIL=you@example.com \
  -e ADMIN_PASSWORD='a long password' \
  -e WORKSPACE_NAME='Your Company Ltd' \
  api dist/bootstrap.mjs
```

This creates the workspace and seeds the object catalogue, the roles and the
lookup lists. It is idempotent: running it again changes nothing. To keep the
password out of your shell history, put a space before the command (bash and
zsh skip such lines by default), or use `read -rs ADMIN_PASSWORD` and pass
`-e ADMIN_PASSWORD`.

The command ends by printing a `pnpm db:seed` line for demo records. It is
meant for a development checkout and does not run in the container; a
production workspace starts empty.

Sign in at `APP_URL`, then create accounts for the rest of the team under
Settings → Members.

## Put it on HTTPS

Serve FleetERP over HTTPS whenever it is reachable from anything but your own
machine: sessions are cookies.

**With the bundled Caddy.** In `.env`:

```dotenv
DOMAIN=erp.example.com
APP_URL=https://erp.example.com
```

Then rebuild the web image, because `APP_URL` is compiled into it, and start
with the profile:

```bash
docker compose --profile https up -d --build
```

Caddy gets the certificate when it starts and renews it on its own.
From now on, pass `--profile https` to every `up`.

**Behind your own proxy** (nginx, Traefik, a load balancer): leave `DOMAIN`
empty and proxy everything for your domain to `127.0.0.1:8080`, or to
`WEB_PORT`. Send `X-Forwarded-Proto`. If the proxy runs on another host, set
`WEB_BIND` to an address that host can reach, and restrict that port with a
firewall.

## Upgrade

```bash
cd fleeterp/docker
./backup.sh backup
git pull
docker compose up -d --build
```

`up` rebuilds the images and runs `migrate`. The new API and worker start
only after the migrations have succeeded. A failed migration leaves the old
containers running; see [Troubleshooting](#troubleshooting).

Read [CHANGELOG.md](../CHANGELOG.md) before upgrading across releases.
Releases are tagged `vX.Y.Z`; to pin one, check out its tag instead of `main`.

To roll back, check out the previous version and rebuild. If the new version
had already migrated the database, restore the backup you took first:
migrations only go forward.

## Back up

`backup.sh` in this folder dumps the database and archives the uploaded
files into `docker/backups/`:

```bash
./backup.sh backup        # fleeterp-fleeterp-<UTC time>.dump (+ .sha256) and fleeterp-storage-<UTC time>.tar.gz
./backup.sh verify        # restores the newest dump into a scratch database and compares row counts
```

The dump is in Postgres's custom format, compressed. It is written under a
temporary name and kept only once `pg_restore` can read it. Files older than
`BACKUP_KEEP_DAYS` (14) are pruned. `BACKUP_DIR` writes somewhere else.

A backup on the same disk as the database is lost with it. Copy the folder
off the server, for example nightly from cron:

```cron
15 2 * * *  cd /opt/fleeterp/docker && ./backup.sh backup && rclone copy backups remote:fleeterp-backups
0 4 * * 0   cd /opt/fleeterp/docker && ./backup.sh verify
```

With `STORAGE_DRIVER=s3` the files are not archived. Turn on versioning on
the bucket instead.

## Restore

Stop everything that writes, restore, start again:

```bash
docker compose stop api worker
./backup.sh restore backups/fleeterp-fleeterp-20261130T021500Z.dump
./backup.sh restore-files backups/fleeterp-storage-20261130T021500Z.tar.gz
docker compose up -d
```

`restore` checks the checksum and asks you to type the database name. It then
replaces every table in one transaction, so a failed restore leaves the
database as it was. Restore the database and the files from the same night,
or attachments will point at files that are missing.

**On a new server:** install as above with the old `.env` (at least the same
`POSTGRES_PASSWORD` and `CREDENTIALS_ENCRYPTION_KEY`). Run
`docker compose up -d --build`, then the restore steps. Skip the bootstrap: the
administrator is in the dump.

## Operate

```bash
docker compose ps                     # state and health of each service
docker compose logs -f api worker     # JSON logs, one line per event
docker compose restart worker
docker compose exec postgres psql -U fleeterp fleeterp
```

- **Mail.** Each workspace sends through its own SMTP account, set in
  Settings. The password is encrypted with `CREDENTIALS_ENCRYPTION_KEY`.
- **Billing.** The worker runs the billing schedule, one workspace at a
  time. Keep exactly one worker: two would bill the same workspace at once
  and raise the same invoice twice.
- **Changing `APP_URL`.** Rebuild with `docker compose up -d --build`. The old
  address stops working for sign-in, because cookies and CORS are bound to it.
- **Rotating `BETTER_AUTH_SECRET`.** Edit `.env` and run
  `docker compose up -d`. Everyone is signed out.
- **`CREDENTIALS_ENCRYPTION_KEY`.** Do not change it. If it is lost or
  changed, the stored SMTP passwords can no longer be read, and each
  workspace has to enter its password again.
- **Postgres major upgrades** (17 → 18) are not automatic. Take a dump,
  change the image, start with an empty volume, and restore into it.

## Troubleshooting

**`migrate` exited with a non-zero code.** Run `docker compose logs migrate`.
The API stays on the previous version until migrations succeed. Fix the cause,
which is usually the database being unreachable or out of disk, and run
`docker compose up -d` again.

**The api container restarts in a loop.** The API checks its environment at
boot and refuses to start with a missing or invalid value. The log names it:
`docker compose logs api | head -40`. Secrets must be at least 32 characters.

**Sign-in fails, or the browser console shows CORS errors.** `APP_URL` does
not match the address in the browser exactly: scheme, host and port all
count. Fix `.env` and rebuild with `--build`.

**Uploads over 1 MB fail with 413.** Another proxy in front of `web` has a
lower body-size limit. FleetERP accepts up to `STORAGE_MAX_BYTES` (25 MB).

**Caddy cannot get a certificate.** DNS for `DOMAIN` must point at this
server, and ports 80 and 443 must be reachable from the internet. Check
`docker compose logs caddy`.

**Port 8080 is taken.** Set `WEB_PORT` in `.env` and run
`docker compose up -d`.

## Uninstall

```bash
docker compose --profile https down             # stops and removes the containers; data stays
docker compose --profile https down --volumes   # also deletes the database and the files
```

`--volumes` cannot be undone. Take a backup first.
