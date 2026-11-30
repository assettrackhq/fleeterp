# 6. Conventions

Rules that exist so review can be about the problem instead of about style.
Everything mechanical is enforced by Biome or TypeScript; what is listed here is
the part a tool cannot check.

## Naming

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

`nameSingular` / `namePlural` on `ObjectMetadata` are the single source for the
URL segment, the router key and the table name. They are not three decisions.

## Files

**One export per file, named, matching the filename.** No default exports —
`noDefaultExport: 'error'` in `biome.json`. Default exports make a symbol
un-greppable, because every importer can rename it.

The exceptions Biome is configured to allow: `vite.config.ts`,
`drizzle.config.ts`, and TanStack Router's generated route tree.

Module folder shape, on both sides of the wire:

```
<module>/
├── components/
├── hooks/
├── stores/
├── types/
├── constants/
└── utils/
```

Do not create a subfolder before it has two files in it.

## Imports

Order (Biome sorts automatically): node builtins → external → `@fleeterp/*`
workspace → `@/` absolute → relative.

- `@/` inside `apps/web`; no `../../..` reaching out of a module.
- A module imports another module's **public exports**, never its internals. If
  `modules/job-form` needs something from `modules/asset`, it imports what
  `modules/asset` exports and nothing deeper.
- `import type` for types (`verbatimModuleSyntax` makes this mandatory).
- Contracts are imported by both sides. Nothing else is.

### The dependency rule

```
packages/contracts   ← imported by everyone, imports nobody
packages/shared      ← imports contracts
apps/api             ← imports contracts, shared
apps/web             ← imports contracts, shared, and apps/api as a TYPE only
ui/                  ← imports nothing from modules/ or contracts
```

The last line is the one that decays first. Grep test:

```bash
rg "@/modules|@fleeterp/contracts" apps/web/src/ui
```

Empty output, or a component is in the wrong folder.

## TypeScript

- **No `any`.** `unknown` at the boundary, then a zod parse. `as` only for
  narrowing a literal that TypeScript cannot infer — never to silence an error.
- **`strict` plus `noUncheckedIndexedAccess`.** `array[0]` is
  `T | undefined` and must be handled. This is deliberate: the legacy system's
  `props.data[0].name` pattern is exactly how a blank list becomes a white screen.
- **`erasableSyntaxOnly`.** No enums, no parameter properties, no namespaces.
  Use `as const` objects with a derived union:

  ```ts
  export const VIEW_TYPES = ['TABLE', 'BOARD', 'CALENDAR'] as const;
  export type ViewType = (typeof VIEW_TYPES)[number];
  ```

- **Exhaustiveness over defaults.** A `switch` on a closed union gets a
  `default: assertNever(value)` so adding a `FieldType` breaks the build in every
  place that must change.
- **Types derive from schemas**, not the other way round:
  `type Customer = z.infer<typeof customerDetailSchema>`.
- `isDefined(x)` instead of `!!x` or `if (x)`. `0`, `''` and `false` are valid
  field values, and a truthiness check silently drops all three.

## React

- Function components, named export, no `React.FC`.
- **Props destructured in the signature**, with the props type declared above.
- **Prefer event handlers to `useEffect`.** An effect that reacts to a user
  action is a double render and a race. Legitimate effects: subscriptions,
  imperative focus, and cleanup.
- **Never mirror server data into `useState`.** TanStack Query owns it. A
  `useState(props.record.name)` is stale the moment the query refetches.
- **State location, in priority order:**
  1. URL search params — anything a user might bookmark, share or return to:
     filters, sorts, page cursor, selected tab, open record id.
  2. TanStack Query — anything the server owns.
  3. `useState` — local widget state (an open dropdown, a draft input).
  4. Zustand — only genuinely cross-cutting UI flags (command menu, side panel,
     overlay stack). Three stores today. If a fourth appears, justify it.
- **`useMemo` when the value feeds a dependency array or a virtualised list**,
  not as reflexive decoration.
- Keys are stable record ids. Never the array index in a list that can reorder —
  and every list here can reorder.

## Field types — the protected boundary

> Never branch on `field.type` outside `modules/field/`.

A `if (field.type === 'SELECT')` anywhere else means the registry is missing a
capability. Add the capability to `FieldTypeDefinition`; do not add the branch.
This single rule is what keeps adding a field type at four files instead of
forty. See [02-frontend.md](02-frontend.md#field-type-registry).

## API and data

- **Input validated, output declared.** Every procedure has `.input()` and
  `.output()` with schemas from `packages/contracts`.
- **`workspaceId` from the session.** It is never an input field. See
  [05-auth-rbac-tenancy.md](05-auth-rbac-tenancy.md#tenancy--one-rule).
- **`requirePermission()` on every procedure** except `session.get` and `health`.
- **Three read schemas per object** (list / picker / detail). A field does not
  get into the list schema by being in the detail schema.
- **Cursor pagination.** No `offset`, no `?page=N`.
- **Money as `amountMicros: integer` + `currencyCode`.** Never a float.
- **Soft delete.** `deletedAt` in every scope, via `scopedFrom()`.
- **Dates over the wire are ISO 8601 UTC strings.** Formatting is a display
  concern and happens in the `Display` component, once per field type.

## Styling

- Tailwind utilities in the markup. No CSS modules, no styled-components.
- **Semantic tokens for anything with meaning.** `text-status-danger`, not
  `text-red-600`. Raw palette colours only inside `@theme` in
  `src/styles/index.css`.
- The API sends a `tone`; the client maps it to a token. Colour never travels
  over the wire.
- `cn()` for conditional classes, always.
- Spacing on the Tailwind scale. No arbitrary values (`p-[13px]`) without a
  comment saying what it is aligning to.

## Comments

Comment the **why**, never the what. A comment that restates the code is noise
that will go stale.

Worth a comment: a non-obvious business rule (`// completed writes the form's
asset edits back to the asset master`), a deliberate simplification with its
ceiling and upgrade path, a workaround with a link.

Not worth a comment: anything a reader gets from the identifier.

## Commits

Conventional commits, scoped by workspace:

```
feat(web): inline edit for select fields
fix(api): scope the picker query to the active workspace
chore(repo): bump tanstack router
```

One logical change per commit. A migration ships in the same commit as the code
that needs it.

## Review checklist

Six questions, in order:

1. Is `workspaceId` taken from the session?
2. Does the procedure declare a permission?
3. Is there a `field.type` branch outside the registry?
4. Does anything in `ui/` import from `modules/` or `contracts`?
5. Is server data copied into `useState`?
6. Is list state in the URL rather than in a store?
