# Contributing to FleetERP

Bug reports, fixes and features are welcome. This page covers how to get the
code running, how the code is organised, and what a pull request needs to be
merged.

- [Before you write code](#before-you-write-code)
- [Set up](#set-up)
- [How the code is organised](#how-the-code-is-organised)
- [The five rules](#the-five-rules)
- [Code style](#code-style)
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

You need Node 24, pnpm (Corepack picks the version pinned in
`package.json`), and Docker for Postgres and Redis.

```bash
git clone https://github.com/assettrackhq/fleeterp.git
cd fleeterp
corepack enable
pnpm install
docker compose up -d              # Postgres 17 and Redis 8 on 127.0.0.1
cp .env.example .env              # then set the two secrets, see the comments
pnpm db:migrate
ADMIN_EMAIL=you@example.com ADMIN_PASSWORD='dev password' pnpm db:bootstrap
pnpm dev                          # API on :3000, web on :5174
```

`db:bootstrap` prints a `WORKSPACE_ID=… pnpm db:seed` line. Run it to fill the
workspace with sample customers, assets and invoices. Mail and the nightly
billing run are a separate process: `pnpm --filter @fleeterp/api worker`.

The API refuses to boot without a valid `.env`: `apps/api/src/lib/env.ts`
parses it with zod at startup, so a missing variable is a startup error.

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
| A business object            | a table, metadata rows and three schemas                 | `db/schema`, `contracts/domains`; no new routes and no new screens                          |
| A field type                 | four files                                               | `FieldType.ts`, `valueSchemas.ts`, `filterOperators.ts`, `field/{display,input}`            |
| A verb on one object         | a procedure and one registry entry                       | `modules/<domain>/`, `router/`, `record-actions/objectActions.ts`                           |
| A report                     | a definition and its query                               | `modules/report/`; it returns its columns as field metadata                                 |
| A bespoke screen             | a module folder                                          | only when the generic engine cannot express it                                              |

If a change needs a new route file, stop and check: `$objectSlug` already
covers every list and every record page.

The [stack/](stack/README.md) folder explains each layer and why it was
chosen. Read the relevant file before a non-trivial change:

| You are about to             | Read                                                             |
| ---------------------------- | ---------------------------------------------------------------- |
| add or change an entity      | [stack/04-data-and-metadata.md](stack/04-data-and-metadata.md)   |
| touch the frontend           | [stack/02-frontend.md](stack/02-frontend.md)                     |
| touch the API                | [stack/03-backend.md](stack/03-backend.md)                       |
| touch auth or permissions    | [stack/05-auth-rbac-tenancy.md](stack/05-auth-rbac-tenancy.md)   |

## The five rules

These are the rules that cause real damage when broken. Everything else is
style, and review will point it out.

1. **`workspaceId` comes from the session.** Never from an input, a param or a
   header. Every read goes through `scopeConditions()`, which also applies the
   soft-delete filter.
2. **Every oRPC procedure declares `requirePermission()`.** The only exceptions
   are `session.get` and `/health`. Hiding a menu item is not authorisation.
3. **Never branch on `field.type` outside `modules/field/`.** If you want to,
   the field registry is missing a capability: add the capability.
4. **Colour never travels over the wire.** The API sends a `tone` and
   `toneBadge` maps it. No Tailwind classes in a payload.
5. **Money is `{ amountMicros: integer, currencyCode }`.** Never a float.

## Code style

Biome enforces formatting and most of this. The rest:

- **Named exports only**, one per file.
- **Files under about 200 lines.** Past that, split by responsibility into
  `components/`, `hooks/` and `utils/`. A registry or a token table is exempt.
- **No `any`.** Use `unknown` at the boundary, then a zod parse.
- **No enums, namespaces or parameter properties** (`erasableSyntaxOnly`).
  Use `as const` arrays with a derived union.
- **`isDefined(x)`, not `!!x`.** `0` and `''` are valid field values.
- **Prefer event handlers to `useEffect`**, and never copy server data into
  `useState`: TanStack Query owns it.
- **List state lives in the URL.** Filters, sorts, the cursor and the open
  record are search params, so every list is a shareable link.
- **Semantic Tailwind tokens** (`text-tone-danger`, `bg-card`), never raw
  palette colours outside `styles/theme.css`.
- **Web modules are foundations or features, and imports run one way.**
  `field/`, `record-picker/`, `record-mutations/`, `object-metadata/`,
  `permissions/` and `theme/` know nothing about the screens that use them.
  `moduleGraph.test.ts` fails on a cycle.

Naming: `PascalCase.tsx` for components, `useThing.ts` for hooks,
`camelCase.ts` for everything else, `kebab-case/` for folders and
`snake_case` for database identifiers.

Things that surprise newcomers:

- **`@/` imports exist in the web app only.** `apps/api` uses Node subpath
  imports (`#/…`), because the web typecheck pulls API sources into its
  program and cannot see the API's tsconfig paths.
- **The web typecheck compiles `apps/api` too**, since it imports `AppRouter`
  as a type. An API type error therefore shows up under `@fleeterp/web`.
- **TypeScript 7 ships `tsc` as the native compiler.** There is no separate
  `tsgo` binary.
- **`routeTree.gen.ts` is generated** by the TanStack Router plugin. Never
  edit it.

## Tests

API tests run against a real Postgres database, `fleeterp_test`. Each test
file gets a workspace of its own, seeded from `db/catalogue.ts`, so a query
that forgets its `workspaceId` finds a neighbouring file's rows and fails.
Add or update tests for behaviour you change.

## Opening the pull request

- Keep a pull request to one logical change. A schema change ships with its
  migration (`pnpm db:generate`) and the code that needs it.
- Commit messages follow
  [Conventional Commits](https://www.conventionalcommits.org/), scoped by
  workspace: `feat(web): …`, `fix(api): …`, `chore(repo): …`.
- User-visible changes get a line under **Unreleased** in
  [CHANGELOG.md](CHANGELOG.md).
- Run the checks locally first:

```bash
pnpm check      # Biome, sherif and tsc across every workspace
pnpm test       # needs `docker compose up -d`
pnpm lint:deps  # knip: dead exports and unused dependencies
```

CI runs the same commands plus the build. A pull request with red CI is not
reviewed.

## License

FleetERP is licensed under the [GNU AGPL v3](LICENSE). By contributing, you
agree that your contribution is licensed under the same terms.
