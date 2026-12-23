# 7. Tooling and CI

pnpm 12 workspaces · Turborepo 2.10 · Biome 2.6 · knip 6 · sherif 1 ·
lefthook 2 · Vitest 5 · Playwright · GitHub Actions.

The binding development rules live in [AGENTS.md](../AGENTS.md). This document
explains the tooling and how CI applies them.

## Monorepo

```
fleeterp/
├── apps/
│   ├── web/          Vite SPA
│   └── api/          Hono server + worker
├── packages/
│   ├── contracts/    zod schemas, field types, metadata types — isomorphic
│   ├── shared/       pure helpers used by both sides
│   └── config/       shared tsconfig base
└── stack/            this folder
```

Four workspaces and one shared config, not fourteen. Twenty's monorepo has
`twenty-front`, `twenty-server`, `twenty-ui`, `twenty-shared`, `twenty-emails`,
`twenty-zapier` and more because it ships a product, a design system and
integrations separately. We ship one application, so the split is only where a
real boundary exists: **what both sides must agree on** (`contracts`) and
**what both sides can reuse** (`shared`).

`packages/config` exists only to give the two apps one `tsconfig.base.json` to
extend, so a compiler flag is changed in one place.

### Why pnpm

Workspace protocol (`workspace:*`) resolves to the local package with no build
step, and the symlinked store keeps phantom dependencies out — a package can
only import what its own `package.json` declares. `.npmrc` turns off
`strict-peer-dependencies` because Better Auth, Drizzle and oRPC all publish
peer ranges that lag their own releases.

## Scripts

From the repo root:

| Command | Does |
| --- | --- |
| `pnpm dev` | web and api together on their worktree-specific ports, via Turbo |
| `pnpm build` | builds every workspace in dependency order |
| `pnpm typecheck` | `tsc --noEmit` in every workspace |
| `pnpm lint` / `pnpm lint:fix` | Biome check / check --write |
| `pnpm doc-paths` | every file named in the instructions and docs exists |
| `pnpm max-lines` | source files stay at most 350 lines |
| `pnpm test` | commit-message unit tests, then Vitest in every workspace |
| `pnpm bootstrap:dev` | create missing local config, start Postgres and Redis, migrate and load an administrator plus sample data |
| `pnpm verify` | every CI check except the two Docker images, stopping at the first failure |
| `pnpm db:generate` | Drizzle migration from the schema diff |
| `pnpm db:migrate` | create the derived development database and apply migrations |
| `pnpm db:cleanup` | drop only this worktree's derived development and test databases |
| `pnpm db:studio` | Drizzle Studio |
| `pnpm db:bootstrap` | the first administrator and their workspace — idempotent |
| `pnpm db:seed` | metadata catalogue, default views, demo records — idempotent |
| `pnpm db:backup` / `db:backup:verify` / `db:restore` | database dump, proof it restores, restore — see [Backups](#backups) |
| `pnpm storage:backup` | archive of uploaded files when `STORAGE_DRIVER=local` |

Turbo caches `build`, `typecheck` and `test` by input hash; `dev` is marked
`persistent` and uncached. The cache is local by default — turn on remote
caching when a second developer joins, not before.

`lint` deliberately runs Biome once at the root rather than per workspace. One
process across ~1,500 files finishes faster than Turbo's orchestration overhead,
and there is a single ignore list to maintain.

## TypeScript 7

TypeScript 7 ships the Go port *as* `tsc`; there is no separate `tsgo` binary
to install. Same type system as 5.x, roughly
an order of magnitude faster, which is the difference between a typecheck that
runs on every save and one that runs in CI only.

Base config, in `tsconfig.base.json`:

```jsonc
{
  "target": "ES2023",
  "module": "preserve",
  "moduleResolution": "bundler",
  "strict": true,
  "noUncheckedIndexedAccess": true,
  "erasableSyntaxOnly": true,
  "verbatimModuleSyntax": true,
  "isolatedModules": true,
  "noEmit": true
}
```

`erasableSyntaxOnly` is not cosmetic: it guarantees every file can be stripped
of types without a transform, which is what lets Vite, `tsx` and Node's own
type-stripping all run the same source. It costs enums and parameter properties.
Neither is missed — see [06-conventions.md](06-conventions.md#typescript).

## Four linters, four jobs

No overlap between them — each one catches a class the others structurally
cannot:

| Tool | Catches | Run |
| --- | --- | --- |
| Biome | formatting, lint rules, import order | `pnpm lint` |
| sherif | workspace drift: two versions of one dependency, unordered or missing manifest fields | `pnpm lint:workspace` |
| knip | unused files, unused exports, unlisted and unused dependencies | `pnpm lint:deps` |
| lefthook | commit messages, Biome and sherif on staged files before a commit, typecheck before a push | installed by `pnpm bootstrap:dev`, or by `pnpm hooks` |

`pnpm check` is the first three plus `pnpm typecheck` — the command to run
before saying a task is done.

sherif earns its place in a monorepo specifically: the failure it catches (two
workspaces resolving different versions of React, or of zod) produces runtime
behaviour that no type error and no unit test will show you.

## Biome instead of ESLint + Prettier

One binary, one config, one pass: format, lint and import sorting. The
alternative is ESLint with a typescript-eslint parse of the whole program plus
Prettier plus `eslint-plugin-import` — three tools, three configs, and a lint
step measured in minutes on a codebase this size.

What we configure beyond the recommended set:

- `noDefaultExport: 'error'` — the rule that keeps every symbol greppable.
- `useNamingConvention: 'off'` — the metadata layer legitimately carries
  `SCREAMING_SNAKE` field-type keys and snake_case DB identifiers.
- 80-column width, single quotes, trailing commas — so a diff is a line, not a
  reflow.

Ignored: `dist`, `routeTree.gen.ts` (TanStack Router generates it), and
`db/migrations` (Drizzle generates it, and generated SQL is never hand-edited).

## Testing

Three levels, and the boundary between them is what gets tested where:

| Level | Tool | Covers |
| --- | --- | --- |
| Unit | Vitest | contracts (schemas, operator tables), pure helpers, the field registry, ICCID derivation, credential encryption |
| Integration | Vitest + a real Postgres | services end to end: writes, rules, permission, tenancy scoping, pagination, the activity log, SIM batch posting, reports |
| E2E | Playwright | the flows that would cost money to break |

**Isolation is by worktree and tenant, not by truncation.** `test/globalSetup.ts`
creates a worktree-specific database ending in `_test` (and refuses any database
name without that suffix) and migrates it once; each test file then calls
`createTestWorkspace()`, which seeds a fresh workspace from `db/catalogue.ts` —
the same definitions the deployment
ships, so a test cannot pass against a catalogue the application does not have.
Running that way is also the tenancy assertion: a query that forgets its
`workspaceId` finds a neighbouring test's rows and fails. Development queues
and rate-limit keys also have worktree-specific prefixes, including when two
paths resolve to the same Redis logical database.

**The tests that must exist before anything ships:**

1. **Tenancy.** For every list procedure: a user in workspace A cannot see
   workspace B's rows. Parameterised over the object catalogue, so a new object
   is covered the day it is added.
2. **Permissions.** Every procedure without `requirePermission` fails a test that
   walks the router tree. This is a structural assertion, not a per-route test.
3. **Field types.** For each `FieldType`: the value schema round-trips, every
   operator in its list builds valid SQL, and the registry has a `Display` and an
   `Input`. Adding a type to the union without adding the rest breaks the suite.
4. **Read-model leakage.** `customerListSchema` does not contain contact details
   — a list endpoint returns what the list shows and no more.
5. **The catalogue matches the schema.** Every non-nullable field whose column
   has a database default carries the same `defaultValue` in metadata, asserted
   structurally rather than per object — otherwise a create form rejects a value
   the database would have filled in.

E2E flows worth the maintenance: login → workspace switch; create a customer;
filter and sort an asset list and reload the URL; the job form wizard through to
`completed`, asserting the asset master was updated; a SIM batch post.

Not tested: component rendering in isolation. A snapshot of a table cell tells
you the snapshot changed, not that anything is wrong.

## CI

GitHub Actions run six jobs in `.github/workflows/ci.yml`, with browser tests
after the three build gates:

```
lint ───────┐
test ───────┼─ build ─ e2e
migrations ─┘
commits     (independent)
```

A separate `.github/workflows/pull-request.yml` checks the proposed squash
commit and pull request size. Its `pull_request` trigger includes `edited`, so
fixing the title or description reruns only this lightweight check rather than
all application tests. Forked pull requests use the same workflow with read-only
permissions and no secrets.

- `commits` — every commit added by a pull request, using the same validator
  as the local `commit-msg` hook. Full git history is fetched; no application
  dependencies are needed.
- pull request metadata — the title and description use that validator too;
  more than 1,500 changed lines produces a warning, not a failure. Generated
  files and `pnpm-lock.yaml` do not count toward the total.
- `lint` — `pnpm doc-paths`, `pnpm max-lines`, `pnpm check` (Biome, sherif,
  typecheck) and knip. The web build runs first: `routeTree.gen.ts` is
  generated, not committed, and the typecheck reads it.
- `test` — every workspace's Vitest, the API's against a Postgres service
  container; the suite creates and migrates a worktree-specific `_test`
  database itself, the same path it takes on a laptop.
- `migrations` — see below.
- `build` — both apps, then both Docker images, so a Dockerfile that no longer
  builds fails the change that broke it rather than the next deploy.
- `e2e` — Playwright workflows against the built web app, the real API and a
  seeded Postgres service. Its setup recreates only `fleeterp_e2e_test` and
  refuses a database whose name does not end in `_test`. Browser sessions
  exercise the real sign-in screen and its mandatory TOTP verification.

### Release notes

The [changelog rule](../AGENTS.md#commits-and-pull-requests) keeps parallel pull
requests from competing to edit the same **Unreleased** section. Commit messages
and pull request descriptions give the release author the context needed to
write those notes.

### Migrations in CI

Every PR that changes `db/schema` must contain the generated migration. CI runs
`pnpm db:generate` and fails if the working tree is dirty afterwards — a schema
change without its migration cannot merge.

## Local development

```bash
pnpm install
pnpm bootstrap:dev                 # config, postgres 17, redis 8, admin and data
pnpm dev                           # derived web and api ports
```

With Node 26, install Corepack with `npm install --global corepack` and run
`corepack enable` before the first `pnpm install`. The setup prints its generated
development sign-in credentials. Set `ADMIN_EMAIL`, `ADMIN_PASSWORD` or
`WORKSPACE_NAME` beforehand to choose them instead.

`bootstrap:dev` never replaces an existing `.env` or administrator password,
and it forcibly disables the seed's destructive reset mode. It is safe to
repeat. Running `db:bootstrap` and `db:seed` yourself remains useful for custom
development setups: the first needs `ADMIN_EMAIL` and `ADMIN_PASSWORD`; the
second needs the `WORKSPACE_ID` it prints.

Both extra steps are there because of a rule stated elsewhere in this folder.
`db:bootstrap` exists because [`disableSignUp`](05-auth-rbac-tenancy.md) means
the application cannot make its own first user. `db:seed` is split from it
because the catalogue is workspace-scoped: there must be a workspace before
there is metadata to put in it.

The derived ports are stable for a worktree path, and the web port is pinned
with `strictPort`. A port shift would leave the browser on an origin that is
not `WEB_ORIGIN`, so auth rejects the mismatch. Failing at startup surfaces
the misconfiguration instead of a session error.

The seed generates `SEED_CUSTOMERS` customers (250 by default) with three assets
each, from a fixed-seed PRNG: the same names and numbers every time, which makes
a screenshot in an issue reproducible on another machine. It also seeds contacts,
`SEED_JOB_FORMS` job forms and `SEED_SIM_CARDS` SIM cards, and it links a SIM
that is fitted to a device to that device's `simCardIccid`, so the SIM-on-asset
report has something to match on.

Re-running it leaves an existing workspace alone, object by object. Changing the
*shape* of an object — a new field, a renamed status — therefore needs

```bash
SEED_RESET=1 WORKSPACE_ID=… pnpm db:seed
```

which drops this workspace's catalogue, views and demo records and seeds them
again. It does not touch users, workspaces or the workspace profile.

`apps/api/src/lib/env.ts` parses the environment with zod at boot. A missing or
malformed variable is a startup failure with the variable named — not a
`undefined` that surfaces three screens later as a connection error.

Secrets never reach the repo: `.env` is ignored, `.env.example` carries keys with
placeholder values only, and `CREDENTIALS_ENCRYPTION_KEY` is generated per
environment.

## Deployment

To run the whole product on one server, use the Compose stack in `docker/`
and its runbook, [docker/README.md](../docker/README.md): it builds both
images, runs the migrations before the API starts, and serves the web client
and the API from one origin. What follows is how the images are made.

One `Dockerfile` at the root, two images:

```bash
docker build --target api -t fleeterp-api .
docker build --target web -t fleeterp-web \
  --build-arg WEB_ORIGIN=https://app.example.com .
```

- **api** — `tsdown` bundles one file per process (`apps/api/tsdown.config.ts`):
  `index`, `worker`, `migrate` and `bootstrap`, with **every dependency inside** —
  the image has no `node_modules` and no package manager, only Node and
  `dist/`. It runs on distroless Node (no shell, not root). Stateless; scale
  horizontally. Configuration is the environment, parsed at boot — nothing is
  baked in. The orchestrator's liveness probe is `GET /health`.
- **worker** — the same image with `dist/worker.mjs` as its command. Separate
  process, so a long PDF render cannot delay a request. Run one: the billing
  scheduler is upserted on start, and billing runs at concurrency 1.
- **migrations** — `dist/migrate.mjs`, a release step before the new api
  starts, never at boot. Two instances racing a migration is a lock contention
  bug you only see in production. It applies the same folder, into the same
  table, as `pnpm db:migrate` — without drizzle-kit, which the image does not
  carry.
- **first administrator** — `dist/bootstrap.mjs` with `ADMIN_EMAIL` and
  `ADMIN_PASSWORD`, once; it is idempotent.
- **web** — `vite build` served by nginx (`docker/nginx.conf`): every route
  falls back to `index.html`, hashed assets are cached for a year, `index.html`
  and `sw.js` never. The browser calls the API, files and print routes on its
  own origin; nginx forwards them to `api` (`docker/api-proxy.conf`). Vite does
  the same for local development. The production bundle has no API origin, so
  one web image can serve multiple domains. `WEB_ORIGIN` only supplies the
  absolute social-image URL in `index.html`.
- **files** — `STORAGE_DRIVER=s3` for anything with more than one api
  instance; `local` writes to `/data/storage` in the container, which is a
  volume or it is lost on redeploy.

### Public demo

<https://demo.fleeterp.app> is the web app with the API running inside the
page, so it has no server, no database and nothing to leak.
It is built with:

```bash
pnpm --filter @fleeterp/api demo:snapshot   # → apps/web/.demo/snapshot.tar.gz
pnpm --filter @fleeterp/web build:demo      # vite build --mode demo
pnpm --filter @fleeterp/web dev:demo        # the same, on the dev server
```

- **the snapshot** — `apps/api/src/demo/snapshot.ts` starts PGlite (Postgres
  compiled to WebAssembly) behind its wire-protocol server and runs the real
  `migrate`, `bootstrap` and `seed` against it. Then it writes the data
  directory out as a ~12 MB archive. The records are the ones `pnpm db:seed`
  produces. Then `demo/rebrand.ts` moves them from the legacy tenant to Harbour
  Telematics, a fictional tracker and vehicle-camera integrator in Warsaw,
  using US dollars: names, places, phones, carriers, `TP-` → `HT-` numbering
  and the company profile. Its customers are the fleets whose vehicles it
  equips and monitors. The build fails if any legacy-tenant or Papua New Guinea
  detail survives. `demoBuild.ts` does the same for the few values the code
  states (default currency, the tax's name, form examples). The sign-in is
  `morgan.vale@harbourtelematics.example` / `fleeterp-demo`.
- **the build** — `apps/web/demoBuild.ts` swaps, by resolved path, the
  modules a browser cannot host for the stand-ins in `apps/api/src/demo/shims/`:
  Postgres becomes PGlite, and the logger, the request cache, the queues, file
  storage, credential encryption, `node:crypto`/`node:buffer`, pdfmake and
  write-excel-file get browser equivalents. Every route, procedure, permission
  gate and Better Auth itself is the production code. `VITE_API_URL` points at
  `https://api.demo.invalid`, and `src/demo/startDemo.ts` answers every
  request to it in the page. That includes the print and file links.
- **sessions** — a browser drops `Cookie` and `Set-Cookie` on requests and
  responses built in script. So `@fleeterp/api/demo` keeps the cookie jar, and
  sign-in goes through Better Auth's server API. `src/demo/authClient.ts`
  replaces the network auth client.
- **what it cannot do** — send mail or run the nightly billing. There is no
  Redis or worker, and the queues refuse with a message. Every change lives in
  that tab's memory and a reload starts again from the seed. PGlite on
  IndexedDB is not safe across two open tabs.
- **hosting** — `apps/web/wrangler.jsonc`: Cloudflare static assets with SPA
  fallback, `demo.fleeterp.app` as a custom domain. The build emits `_headers`
  so caching matches `docker/nginx.conf`. `wrangler deploy` in
  `apps/web` publishes the build.

The production builds carry none of this: `import.meta.env.VITE_DEMO` is
false at build time, so the import is dropped with it. `pnpm build` and the
api bundle contain no PGlite.

### Backups

Managed Postgres brings point-in-time recovery; turn it on and keep it — that
is the backup against a lost disk. The scripts in `scripts/backup/` are the
other half: a copy that does not depend on the provider, taken before a
migration or an import, and restorable anywhere.

```bash
DATABASE_URL=… pnpm db:backup          # backups/fleeterp-<db>-<UTC time>.dump + .sha256
DATABASE_URL=… pnpm db:backup:verify   # restores the newest dump into a scratch database
DATABASE_URL=… pnpm db:restore backups/fleeterp-….dump
```

- **db-backup.sh** — `pg_dump --format=custom`, written under a `.partial`
  name and renamed only once `pg_restore --list` can read it, with a checksum
  beside it. Dumps older than `BACKUP_KEEP_DAYS` (14) are pruned from
  `BACKUP_DIR` (`./backups`).
- **db-verify-backup.sh** — a backup nobody has restored is a hope. This
  creates a scratch database (on the same server, or `VERIFY_DATABASE_URL`),
  restores into it, compares every table's row count with the live database
  and drops it. A restore error or a missing table fails; counts that moved
  since the dump are listed.
- **db-restore.sh** — checks the checksum, asks for the database's name, and
  restores in one transaction, so a failed restore changes nothing. Stop the
  api and the worker first.
- **storage-backup.sh** — tars `STORAGE_LOCAL_PATH`. With `STORAGE_DRIVER=s3`
  there is nothing to archive: turn on versioning on the bucket.

The api image has no Postgres client, and a workstation's is often older than
the server (pg_dump refuses to dump a newer one), so the scripts run the
client from `postgres:17-alpine` through Docker with host networking unless a
new enough one is on `PATH` (`PG_CLIENT=local|docker` to choose).

Nightly, from a host that can reach the database — and then off it, because a
dump beside the database is lost with it:

```cron
15 2 * * *  cd /opt/fleeterp && DATABASE_URL=… pnpm -s db:backup && STORAGE_LOCAL_PATH=/data/storage pnpm -s storage:backup && rclone copy backups remote:fleeterp-backups
0 4 * * 0   cd /opt/fleeterp && DATABASE_URL=… pnpm -s db:backup:verify
```

### Why the api image is bundled

Installed the ordinary way — `pnpm deploy --prod` — the api image was 465 MB,
and more than half of its `node_modules` was never loaded: better-auth
declares drizzle-kit and vitest as optional peers, pnpm resolves them to the
workspace's dev tools, and they bring vite, rolldown and three copies of
esbuild along. Bundling ships what the code reaches instead of what the
resolver found: 7.7 MB of JavaScript, and a 174 MB image of which Node itself
is most.

What that costs, and where it is handled:

- **Files a dependency reads at run time.** pdfkit reads the standard fonts'
  metrics from its own `data` directory next to its code; the build copies them
  next to the bundle, and `shims` gives the bundled CommonJS its `__dirname`.
- **Optional imports.** The few left in the output — native msgpack, an
  alternative Redis client, Postgres through `pg`, OpenTelemetry — are each
  loaded inside a `try` by the library that wants them. `onlyImport` fails the
  build if anything else escapes the bundle.
- **Production only.** In development the logger hands off to pino-pretty in
  a worker thread, which the bundle does not carry. `pnpm dev` runs the source;
  the bundle runs in the image.
