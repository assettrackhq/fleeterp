# FleetERP development rules

This file is the single source of truth for development rules. Other documents
link to the relevant section instead of restating a rule.
[CONTRIBUTING.md](CONTRIBUTING.md) covers setup and contribution;
[stack/](stack/README.md) explains the architecture and its rationale; and
[docs/agents/factory.md](docs/agents/factory.md) defines the issue-to-merge workflow.

## Layout

| Folder | What belongs there |
| --- | --- |
| `apps/api/` | Hono API and worker, auth, oRPC router, metadata engine, business modules, Drizzle schema, migrations and seeds. |
| `apps/web/` | React SPA, generic record screens, feature modules and the owned UI kit. Read `apps/web/DESIGN.md` before changing a screen. |
| `packages/contracts/` | Isomorphic zod schemas, field and metadata types, permissions; no imports from other workspaces. |
| `packages/shared/` | Pure helpers shared by both apps; may import contracts. |
| `packages/config/` | Shared TypeScript configuration. |
| `docker/` | Production Compose stack, proxy configuration, backup script and deployment runbook. Development Postgres and Redis use the root `docker-compose.yml`. |

## Rules that cause damage when broken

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

The metadata engine, oRPC, workspace scoping and integer money are FleetERP
architecture, not interchangeable styling preferences. Read the relevant file
in [stack/](stack/README.md) before a non-trivial change.

### Naming

| Thing | Convention | Example |
| --- | --- | --- |
| Component file | PascalCase, matches the export | `RecordTableCell.tsx` |
| Hook file | camelCase, `use` prefix | `useRecordFilters.ts` |
| Everything else | camelCase | `buildRecordSchema.ts` |
| Folder | kebab-case | `record-picker/`, `command-menu/` |
| Type / interface | PascalCase, no `I` prefix | `FieldMetadata` |
| Props type | component name + `Props` | `RecordTableCellProps` |
| Constant | SCREAMING_SNAKE | `FIELD_TYPE_REGISTRY` |
| Boolean | `is` / `has` / `can` / `should` | `isActive`, `canEdit` |
| Zod schema | subject + `Schema` | `customerListSchema` |
| DB table | snake_case plural | `job_form_checklists` |
| DB column | snake_case, camelCase in TS | `created_at` → `createdAt` |
| oRPC procedure | `<object>.<verb>` | `customer.list`, `jobForm.changeStatus` |
| Permission | `<resource>.<action>` | `jobForm.complete` |
| URL segment | kebab-case plural, matches `namePlural` | `/sim-cards` |

`nameSingular` and `namePlural` on `ObjectMetadata` are the single source for
the URL segment, router key and table name.

### Files and exports

- Use one named export per file, matching the filename. Default exports are
  allowed only where Biome exempts `*.config.ts` files and
  `apps/api/test/globalSetup.ts`. The generated `routeTree.gen.ts` is excluded
  from Biome checks entirely.
- Keep source files to at most 350 lines. Split by responsibility into
  `components/`, `hooks/` and `utils/` before adding to an oversized file.
- Do not create a module subfolder before it has two files.
- Never edit the generated `routeTree.gen.ts`.

### Imports and module boundaries

Import order is node builtins → external packages → `@fleeterp/*` workspaces →
`@/` absolute imports → relative imports. Biome sorts them automatically.

- `@/` exists only in `apps/web`; `apps/api` uses Node subpath imports (`#/…`).
  Do not use `../../..` to reach out of a module.
- Import another module's public exports, never its internals.
- Use `import type` for types.
- Web modules are foundations or features, with imports running one way.
  `field/`, `record-picker/`, `record-mutations/`, `object-metadata/`,
  `permissions/` and `theme/` must not know about the screens that use them.
- Preserve this dependency graph:

  ```text
  packages/contracts   ← imported by everyone, imports nobody
  packages/shared      ← imports contracts
  apps/api             ← imports contracts, shared
  apps/web             ← imports contracts, shared, and apps/api as a TYPE only
  ui/                  ← imports nothing from modules/ or contracts
  ```

### TypeScript

- Do not use `any`. Use `unknown` at the boundary, then a zod parse. Use `as`
  only to narrow a literal TypeScript cannot infer, never to silence an error.
- Handle `T | undefined` under `strict` and `noUncheckedIndexedAccess` rather
  than assuming an array item exists.
- `erasableSyntaxOnly` forbids enums, namespaces and parameter properties. Use
  `as const` arrays or objects with a derived union.
- Give a `switch` on a closed union a `default: assertNever(value)` so a new
  variant breaks every place that must handle it.
- Derive types from schemas, not schemas from types.
- Use `isDefined(x)`, not `!!x` or a truthiness check, when `0`, `''` or `false`
  is a valid value.

### React and state

- Use function components with named exports, not `React.FC`. Destructure props
  in the signature and declare their type above the component.
- Prefer event handlers to `useEffect`. Legitimate effects include
  subscriptions, imperative focus and cleanup.
- Never mirror server data into `useState`; TanStack Query owns server data.
- Locate state in this priority order:
  1. URL search params for anything a user might bookmark, share or return to,
     including filters, sorts, cursor, selected tab and open record id.
  2. TanStack Query for anything the server owns.
  3. `useState` for local widget state such as an open dropdown or draft input.
  4. Zustand only for genuinely cross-cutting UI flags; justify a new store.
- Use `useMemo` when a value feeds a dependency array or virtualised list, not
  as reflexive decoration.
- Use stable record ids as keys, never array indexes in a reorderable list.

### API and data

- Declare `.input()` and `.output()` on every procedure, using schemas from
  `packages/contracts`.
- Define three read schemas per object: list, picker and detail. A field in the
  detail schema does not automatically belong in the list schema.
- Use cursor pagination, not `offset` or `?page=N`.
- Apply soft delete through `deletedAt` in every scope via `scopeConditions()`.
- Send dates over the wire as ISO 8601 UTC strings. Format once per field type
  in its `Display` component.

### Styling

- Use Tailwind utilities in markup, not CSS modules or styled-components.
- Use semantic tokens such as `text-tone-danger` and `bg-card`. Raw palette
  colours belong only in `apps/web/src/styles/theme.css` and
  `apps/web/src/styles/status-tokens.css`.
- Use `cn()` for conditional classes.
- Use the Tailwind spacing scale. An arbitrary value needs a comment explaining
  what it aligns to.

### Comments

Comment on why, not what. Useful comments capture a non-obvious business rule,
a deliberate simplification with its ceiling and upgrade path, or a workaround
and its cause. Do not narrate what an identifier already makes clear.

## Reusing code from Routly

Code and design from the public `assettrackhq/routly` repository may be reused
under [D16](stack/01-decisions.md#d16--routly-code-and-design-may-be-reused).

- Copy only what the change needs and adapt it to FleetERP. Do not add a shared
  package or depend on a local checkout.
- Name each source file and commit in the commit message.
- Preserve licence notices for third-party code and fonts.
- Never bring code, names or details from a private repository into this public
  one, including in issues, commits and pull requests.

## Where a change goes

The engine is generic: check whether metadata can express the change before
adding code. `$objectSlug` already serves every object list and record page.

| Change | Where |
| --- | --- |
| A field on an object | Its column in `apps/api/src/db/schema/`, metadata in `apps/api/src/db/catalogue/`, and its wire schema in `packages/contracts/src/domains/` when exposed. |
| A business object | Table, object registration, catalogue metadata and list/picker/detail schemas in `apps/api/src/db/schema/`, `apps/api/src/metadata/objectRegistry.ts`, `apps/api/src/db/catalogue/` and `packages/contracts/src/domains/`; no new routes or screens. |
| A report | Definition, query and registry entry in `apps/api/src/modules/report/` or the domain's report folder, such as `apps/api/src/modules/sales/reports/`. |
| An action on one object | Service in `apps/api/src/modules/`, procedure in `apps/api/src/router/`, and registry entry in `apps/web/src/modules/record/record-actions/objectActions.ts`. |
| A permission | Capability in `packages/contracts/src/domains/permissions.ts`, `requirePermission()` on its procedure, and any seeded grants in `apps/api/src/modules/role/defaultRoles.ts`. |
| A bespoke screen | A module under `apps/web/src/modules/domains/`, only when the generic engine cannot express it. Read `apps/web/DESIGN.md` first. |

### Issues

- Keep one issue to one result that one pull request delivers. Split independent
  outcomes into linked issues rather than expanding a PR mid-review.
- Aim for fewer than 500 changed lines, including tests and generated files.
- Link dependencies and related work with full GitHub issue or pull request
  URLs, not only names or numbers.

### Commits and pull requests

- Keep a commit and its pull request to one logical change.
- Write the subject as one present-tense sentence of at most 72 characters,
  with no `feat(api):`-style prefix, issue number or final period.
- Start the body after a blank line. Explain why the change is needed, what the
  diff does not show, and anything deliberately left out.
- End with a final `Checked: <commands and result>` trailer. If nothing ran,
  use `Checked: none` and explain why.
- Do not add tool or model attribution markers.
- A pull request title follows the subject rule. Its description explains why,
  what changes and what is not covered, and ends with the `Checked:` trailer.
- Write [CHANGELOG.md](CHANGELOG.md) at release time from the commits. Pull
  requests do not edit it; describing user-visible changes in the pull request
  gives the release author the necessary context without parallel edit
  conflicts.

## Money and documents

- Define status options in the catalogue and edit rules in
  `apps/api/src/modules/sales/rules.ts`. Status moves through actions, not edits.
- Keep integer arithmetic in `apps/api/src/modules/sales/money.ts`, line pricing
  in `lineRules.ts`, and stored totals in `totals.ts`; never recalculate them in
  a screen or use a float.
- Invoice and credit-note posting live in `invoicePosting.ts` and
  `creditNotePosting.ts`; balances and settlement live in `invoiceBalance.ts`.
  These paths are relative to `apps/api/src/modules/sales/`.
- Cover pricing, totals and document lifecycles in
  `apps/api/test/integration/sales.test.ts`; cover posting, payments, balances
  and credit notes in `apps/api/test/integration/receivables.test.ts`.

## Database changes

Edit `apps/api/src/db/schema/`, then run `pnpm db:generate`. Commit the schema,
generated migration and code that needs it together. Never edit a merged
migration. Never drop or rewrite data in the same release that stops using it:
expand and backfill first, switch the code, then remove the old data or column
in a later release.

## Commands

Run these from the repository root after installing Node 26 and enabling
Corepack. [CONTRIBUTING.md](CONTRIBUTING.md#set-up) explains local services,
environment variables and test database setup.

```bash
pnpm install
pnpm bootstrap:dev  # local config, Postgres, Redis, migrations and sample data
pnpm verify         # web build, checks, dependency lint, tests, migration diff, full build
pnpm --filter @fleeterp/api test src/modules/sim-card/iccid.test.ts  # one file
pnpm test           # every workspace test suite
```

Add or update tests for behaviour you change. API integration tests need a real
Postgres database; see [CONTRIBUTING.md](CONTRIBUTING.md#tests). `pnpm verify`
runs all CI checks except the Docker images and stops at the first failure.

## Read next

| File | When to open it |
| --- | --- |
| `stack/README.md` | To find the architecture document for a non-trivial change. |
| `stack/01-decisions.md` | Before changing architecture, product scope, product identity or development conventions. |
| `stack/02-frontend.md` | Before frontend work; also read `apps/web/DESIGN.md` before changing a screen. |
| `stack/03-backend.md` | Before changing API procedures, modules or the generic record service. |
| `stack/04-data-and-metadata.md` | Before adding or changing an entity, field or catalogue metadata. |
| `stack/05-auth-rbac-tenancy.md` | Before touching auth, permissions, roles or workspace scoping. |
| `stack/06-conventions.md` | To understand the rationale behind conventions; the binding rules are here. |
| `stack/07-tooling-and-ci.md` | Before changing scripts, tests, CI or deployment tooling. |

Add a decision-log entry only when the principal settles a decision; record its
status, date, approver, reason and rejected alternatives. Put an unanswered
business question in an issue instead of guessing. Never delete a changed
decision: mark it **Replaced by D…** and retain its history.
