# 6. Conventions

The binding conventions are in [AGENTS.md](../AGENTS.md). This file explains
why they exist and what goes wrong without them; it deliberately does not keep
a second copy of the rules.

## Naming

Predictable names let a reviewer find a symbol without learning each module's
private vocabulary. The names in metadata matter beyond style:
`nameSingular` and `namePlural` prevent the URL, router key and table name from
drifting into three independent decisions.

See [Naming](../AGENTS.md#naming).

## Files

Default exports make a symbol un-greppable because every importer can rename it.
Named exports, filenames and Biome's `noDefaultExport` check avoid that problem.
The few configuration and generated-file exceptions exist because their tools
require a particular export shape.

The line limit keeps a unit small enough to review and forces a responsibility
boundary to become visible. Splitting by responsibility is the point; moving an
arbitrary block into a helper only to satisfy a count is not. Waiting for two
files before creating a subfolder similarly avoids navigation without a real
boundary.

Module folders reflect the responsibilities found on both sides of the wire:

```text
<module>/
├── components/
├── hooks/
├── stores/
├── types/
├── constants/
└── utils/
```

See [Files and exports](../AGENTS.md#files-and-exports).

## Imports

A stable import order removes noisy diffs, and Biome applies it mechanically.
The more important boundary is semantic: importing a public export lets a
module change its internals without surprising consumers, while reaching into
those internals makes every refactor a cross-module change.

The dependency direction keeps contracts isomorphic and prevents the generic
UI foundations from acquiring knowledge of business screens. The `ui/`
boundary decays first because a convenient import is rarely visible in a
checksum. This grep is a quick review check:

```bash
rg "@/modules|@fleeterp/contracts" apps/web/src/ui
```

Empty output means that boundary remains intact. `moduleGraph.test.ts` checks
for cycles in the wider web module graph.

See [Imports and module boundaries](../AGENTS.md#imports-and-module-boundaries).

## TypeScript

`unknown` plus a zod parse moves uncertain input to a deliberate boundary;
`any` instead disables the checks that would expose a wrong assumption.
`noUncheckedIndexedAccess` makes an empty list visible to the type system. The
legacy pattern `props.data[0].name` is exactly how an empty response became a
white screen.

`erasableSyntaxOnly` lets Vite, `tsx` and Node strip types without a transform.
It costs enums and parameter properties, but a const object retains both the
runtime values and a derived type:

```ts
export const VIEW_TYPES = ['TABLE', 'BOARD', 'CALENDAR'] as const;
export type ViewType = (typeof VIEW_TYPES)[number];
```

Exhaustiveness turns a new union variant into a compile error at every
unhandled use. Truthiness is not an absence check here because `0`, `''` and
`false` are all valid field values.

See [TypeScript](../AGENTS.md#typescript).

## React

An effect that responds to a user action adds a render and creates a race that
an event handler does not have. Server data copied into local state goes stale
as soon as TanStack Query refetches it.

URL state survives reloads and makes a filtered list shareable. Query state
belongs with the server cache; local widget state belongs beside the widget;
only genuinely cross-cutting UI flags justify a global store. These boundaries
also keep the generic record engine reusable across objects.

See [React and state](../AGENTS.md#react-and-state).

## Field types — the protected boundary

A `field.type` branch outside `modules/field/` moves a field-type capability
into one consumer. Repeating that pattern turns adding a type from four
registry files into forty scattered edits. The registry boundary is therefore
what keeps the metadata engine generic.

See [The five rules](../AGENTS.md#the-five-rules) and
[02-frontend.md](02-frontend.md#field-type-registry).

## API and data

Input and output schemas make the two sides of an oRPC call agree, while
separate list, picker and detail read models prevent private detail fields
from leaking into a list response. Cursor pagination remains stable while rows
are inserted, which is important for continuously changing operational data.

Session-derived tenancy, permission checks, soft-delete scoping and integer
money protect data rather than merely its presentation. UTC ISO strings leave
formatting to the field's display component, once, instead of making the API
guess a user's locale.

See [The five rules](../AGENTS.md#the-five-rules),
[API and data](../AGENTS.md#api-and-data) and
[05-auth-rbac-tenancy.md](05-auth-rbac-tenancy.md#tenancy--one-rule).

## Styling

Semantic tokens allow a theme to change without editing every component. A
palette class in an API payload goes further and turns restyling into a data
migration; the registry's tone mapping keeps colour on the client. Consistent
spacing utilities similarly make alignment decisions visible in review.

See [The five rules](../AGENTS.md#the-five-rules) and
[Styling](../AGENTS.md#styling).

## Comments

Comments that narrate code tend to survive after the code changes and then
become misleading. A business rule, a deliberate ceiling or the cause of a
workaround cannot be inferred from an identifier, so recording it saves the
next reader from rediscovering it.

See [Comments](../AGENTS.md#comments).

## Commits

A plain sentence leaves useful space in a short subject and makes the history
readable as release-note input. The body preserves motivation that disappears
once the diff is accepted, while the `Checked:` trailer distinguishes executed
checks from intended ones. Keeping one logical change together also lets a
migration and its consumer be understood and reverted as one unit.

See [Commits and pull requests](../AGENTS.md#commits-and-pull-requests).

## Review focus

Start with the five damaging invariants, then check module boundaries, server
state and list state using the canonical sections linked above. This file
provides the reasoning behind a finding; it is not a second checklist.
