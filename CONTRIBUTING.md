# Contributing to FleetERP

Bug reports, fixes and features are welcome. This page covers how to get the
code running, how the code is organised, and what a pull request needs to be
merged.

- [Before you write code](#before-you-write-code)
- [Set up](#set-up)
- [How the code is organised](#how-the-code-is-organised)
- [Development rules](#development-rules)
- [Tests](#tests)
- [Opening the pull request](#opening-the-pull-request)

## Before you write code

- **Bugs:** open an issue with steps to reproduce first, unless the fix is a
  few lines and obvious.
- **Features:** open an issue describing the problem before the solution.
  FleetERP is built for GPS-tracking and telematics service companies. A
  feature that serves that business is far more likely to be merged than a
  general-purpose ERP module.
- **Something is unspecified:** open an issue with the question rather than
  inventing the business rule. A deliberate placeholder is fine when the code
  says what it cannot do and what would unblock it, as `FilesFieldInput` does.
- **Security problems:** never in a public issue. See [SECURITY.md](SECURITY.md).

## Set up

You need Node 26, pnpm (Corepack picks the version pinned in
`package.json`), and Docker for Postgres and Redis.

```bash
git clone https://github.com/assettrackhq/fleeterp.git
cd fleeterp
npm install --global corepack  # Node 26 no longer bundles Corepack
corepack enable
pnpm install
pnpm bootstrap:dev
pnpm dev                          # derived API and web ports
```

`bootstrap:dev` creates a missing `.env` with generated secrets, installs the
git hooks, starts Postgres and Redis, applies migrations, creates an
administrator and loads sample data. It prints the generated development sign-in credentials. Existing
configuration and records are kept, so it is safe to run again. Set
`WORKSPACE_NAME` before the command to choose those values; an existing
administrator's password is never changed. Without these values it creates an
`admin@example.com` account in the `Local Development` workspace and generates
its password.

Each worktree gets a stable id from its path. Development defaults give it
separate Postgres and Redis databases and application ports while both
containers remain shared. `pnpm db:migrate` creates that worktree's development
database when using the derived URL; explicit URLs are never created
automatically. Bull queues and auth rate-limit keys also use worktree-specific
prefixes, even when two paths resolve to the same Redis logical database. Set
`DATABASE_URL`, `REDIS_URL`, `PORT`, `WEB_PORT`,
`BETTER_AUTH_URL`, `WEB_ORIGIN` or `VITE_API_URL` to override a default.

The API refuses to boot without a valid `.env`: `apps/api/src/lib/env.ts`
parses it with zod at startup, so a missing variable is a startup error. Mail
and the nightly billing run are a separate process:
`pnpm --filter @fleeterp/api worker`.

The web app sends API, upload, file and print requests to its own origin. During
`pnpm dev`, Vite forwards `/api`, `/rpc`, `/files` and `/print` to
`VITE_API_URL`; in the Docker stack, nginx forwards the same paths to the API.
No deployment API hostname is compiled into the production web bundle.

The repository's root `docker-compose.yml` is the development database only.
To run the whole product in containers, see [docker/README.md](docker/README.md).

## How the code is organised

Four workspaces. `packages/contracts` holds the zod schemas that both apps
compile against, so the client and the server cannot disagree about a shape.

The engine is generic. One table component, one record page and one route
pair (`$objectSlug`) serve every business object. What an object is (its
fields, the columns a list opens with, where it appears in the menu) is
metadata in Postgres, seeded from `apps/api/src/db/catalogue.ts`. Before
adding a file, check whether what you want is a metadata row instead:

| Adding                       | Cost                                                     | Where                                                                                       |
| ---------------------------- | -------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| A field on an object         | one column and one metadata row                          | migration and seed                                                                          |
| A select option              | one metadata row, at runtime                             | no code                                                                                     |
| A lookup catalogue           | a table and a catalogue object (`menuGroup: 'masterData'`) | `db/schema`, `metadata/objectRegistry.ts`, seed; it lists itself under Master data in Settings |
| A menu branch                | one column value on each member (`menuParent: 'SIM cards'`) | seed; the sidebar folds them into a collapsible node                                       |
| A saved view                 | a row, created by a user                                 | no code                                                                                     |
| A business object            | a table, metadata rows and three schemas                 | `db/schema`, `packages/contracts/src/domains`; no new routes and no new screens                          |
| A field type                 | four files                                               | `FieldType.ts`, `valueSchemas.ts`, `filterOperators.ts`, `field/{display,input}`            |
| A verb on one object         | a procedure and one registry entry                       | `modules/<domain>/`, `router/`, `record-actions/objectActions.ts`                           |
| A report                     | a definition and its query                               | `modules/report/`; it returns its columns as field metadata                                 |
| A bespoke screen             | a module folder                                          | only when the generic engine cannot express it                                              |

If a change needs a new route file, stop and check: `$objectSlug` already
covers every list and every record page.

The [stack/](stack/README.md) folder explains each layer and why it was
chosen. Read the relevant file before a non-trivial change. Before changing a
screen, also read [apps/web/DESIGN.md](apps/web/DESIGN.md).

| You are about to             | Read                                                             |
| ---------------------------- | ---------------------------------------------------------------- |
| add or change an entity      | [stack/04-data-and-metadata.md](stack/04-data-and-metadata.md)   |
| touch the frontend           | [stack/02-frontend.md](stack/02-frontend.md)                     |
| touch the API                | [stack/03-backend.md](stack/03-backend.md)                       |
| touch auth or permissions    | [stack/05-auth-rbac-tenancy.md](stack/05-auth-rbac-tenancy.md)   |

## Development rules

[AGENTS.md](AGENTS.md) is the single source of truth for architecture
invariants, code conventions, commit messages and pull requests. Read it before
changing code. The [stack/](stack/README.md) documents explain why those
choices were made rather than maintaining another copy of the rules.

## Tests

API tests run against a real Postgres database whose name ends in `_test` and
contains the worktree id. `TEST_DATABASE_URL` can select an explicit disposable
database instead. Each test file gets a workspace of its own, seeded from
`db/catalogue.ts`, so a query that forgets its `workspaceId` finds a
neighbouring file's rows and fails.

The testing rule is in [AGENTS.md](AGENTS.md#tests).

Run `pnpm db:cleanup` when a worktree is no longer needed. It drops only the
two databases derived from that worktree's path, on the configured Postgres
server. It never drops an explicit `DATABASE_URL` or `TEST_DATABASE_URL`.

Browser workflows use Playwright against the built web app, the real API and a
seeded Postgres database. Install Chromium once, then run the suite with Docker
Postgres and Redis available:

```bash
pnpm --filter @fleeterp/web exec playwright install chromium
pnpm --filter @fleeterp/web test:e2e
```

Setup recreates `fleeterp_e2e_test` on each run; `E2E_DATABASE_URL` can select a
different database, whose name must end in `_test`. The API and web preview use
ports 3100 and 5274, overridable with `E2E_API_PORT` and `E2E_WEB_PORT`.
The administrator's test authenticator is enrolled through Better Auth before
the real sign-in screen verifies its TOTP code.

## Opening the pull request

- Follow the
  [commit and pull request rules](AGENTS.md#commits-and-pull-requests).
- Run the checks locally first:

```bash
pnpm verify    # all CI checks except the two Docker images, in order
```

CI runs `pnpm verify` plus the Docker image builds. `verify` stops at the
first failure and needs `pnpm install` and `pnpm bootstrap:dev` first.

## License

FleetERP is licensed under the [GNU AGPL v3](LICENSE). By contributing, you
agree that your contribution is licensed under the same terms.
