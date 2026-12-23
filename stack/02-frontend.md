# 2. Frontend

Vite 8 · React 19.3 · TypeScript 7 · TanStack Router / Query / Table / Form /
Virtual · Tailwind 4 · shadcn/ui on radix-ui.

## Layout

```
apps/web/src/
├── main.tsx                 router + query client wiring
├── routes/                  file-based routes (URL shape only)
├── modules/                 features
│   ├── object-metadata/     the catalogue, loaded once at boot
│   ├── record/              the generic engine
│   ├── command-menu/  navigation/  side-panel/  theme/
│   ├── import-export/  permissions/
│   ├── views/  auth/  workspace/  notifications/
│   ├── activity-log/  attachments/
│   └── domains/             customer · asset · job-form · sim-card
├── ui/                      design system (shadcn output lives here)
├── lib/                     query client, oRPC client, auth client, cn()
└── styles/                  tailwind entry + theme tokens
```

A module folder follows Twenty's shape:

```
<module>/
├── components/      # PascalCase, one export per file
├── hooks/           # useXxx.ts
├── stores/          # zustand, only if genuinely global
├── types/
├── constants/
└── utils/
```

## Routing — the URL is the state

Routes are thin. They validate search params, prefetch, and render a module
component. No business logic ever lives in `routes/`.

```tsx
// routes/_app/$objectSlug/index.tsx
export const Route = createFileRoute('/_app/$objectSlug/')({
  validateSearch: zodValidator(recordIndexSearchSchema),
  loaderDeps: ({ search }) => search,
  loader: async ({ context, params, deps }) => {
    const views = await context.queryClient.ensureQueryData(
      viewsQueryOptions(params.objectSlug),
    );

    return context.queryClient.ensureInfiniteQueryData(
      recordIndexQueryOptions(
        resolveRecordIndexQuery({
          objectName: params.objectSlug,
          search: deps,
          view: findActiveView(views, deps.viewId),
        }),
      ),
    );
  },
  component: RecordIndexPage,
  errorComponent: RecordIndexError,
});
```

The views query comes first because the active view *is* part of the query: its
filters and sorts are what the URL leaves unsaid. Loading records before knowing
the view means a cold load renders rows in a different order from a warm one,
which is the kind of bug that gets reported as "sometimes it is sorted wrong".

`resolveRecordIndexQuery` is therefore shared with the component rather than
duplicated in it — one function decides what a list screen is asking for.

`$objectSlug` is the whole point: `/customers`, `/assets`, `/sim-cards` and every
future object share this one file. Adding an entity adds **zero** routes.

`/settings` is the exception that shows the rule: workspace settings are not a
record list, so they get a route and a hand-written form. Everything that *is* a
record list does not.

Changing a filter is a navigation:

```tsx
const navigate = Route.useNavigate();

navigate({
  search: (previous) => ({ ...previous, filters: nextFilters, cursor: undefined }),
});
```

Back button, bookmarking, sharing a filtered list and deep-linking from an e-mail
all work for free — and the filter shape is type-checked against the same zod
schema the API validates with.

### The document head

Each route declares its own `head()`, and `pageHead()` in `lib/pageHead.ts`
builds it — one title format, "<page> · FleetERP", most specific first, so the
half that identifies a tab survives truncation. The titles that need data take
it from the route's loader, which is also why `$objectSlug` and `$recordId`
prefetch the catalogue: a bookmark should read *Coral Sea Logistics Pty Ltd ·
Customers*, not `/customers/08565f32`.

Only the title. The app is client-rendered, so anything that does not run
JavaScript — a crawler, a Slack unfurl — sees `index.html` and nothing else, and
that is where the description, the preview card, the icons and the manifest
live. React hoists a route's title *above* the static one, so the route wins;
a description rendered the same way would land below and be read by nobody.

The whole application is behind a login, so `index.html` and `robots.txt` both
say `noindex`: there is nothing to index, and saying so is cheaper than relying
on the login to hide it.

## Server state — TanStack Query via oRPC

No hand-written query keys anywhere:

```tsx
const { data } = useQuery(
  orpc.records.list.queryOptions({ input: { objectName, filters, sorts } }),
);

const updateRecord = useMutation(
  orpc.records.update.mutationOptions({
    onSuccess: () => queryClient.invalidateQueries({ queryKey: orpc.records.key() }),
  }),
);
```

Rules:

- **Query owns server data.** Never copy a fetched record into `useState`.
- **`staleTime: 30_000`** globally — dispatch work tolerates half a minute; it
  stops the app refetching on every window focus.
- **Optimistic updates** for inline cell edits only. A table where typing lags
  behind the network is unusable; everything else can wait for the round-trip.
- **Infinite queries** for lists, cursor-based. Offset pagination breaks when a
  record is edited mid-scroll.

## The record engine

### Field type registry

The single most important file in the frontend
(`modules/field/registry.tsx`):

```ts
export type FieldTypeDefinition = {
  Display: ComponentType<FieldDisplayProps>;
  Input: ComponentType<FieldInputProps>;
  defaultColumnWidth: number;
  supportsInlineEdit: boolean;
  align: 'left' | 'right' | 'center';
  formSpan: 'single' | 'full';
  supportsGrouping: boolean;
};

export const FIELD_TYPE_REGISTRY: Partial<Record<FieldType, FieldTypeDefinition>>;
```

Everything else looks a field up here instead of switching on its type:

| Consumer | Uses |
| --- | --- |
| table cell | `Display`, `Input`, `align`, `defaultColumnWidth`, `supportsInlineEdit` |
| detail page | `Display`, `Input` |
| create form | `Input`, `formSpan`, `defaultFieldValue(field)` |
| board | `supportsGrouping` — which fields can become columns |
| filter dropdown | `FILTER_OPERATORS_BY_FIELD_TYPE[type]` from contracts |
| form validation | `FIELD_VALUE_SCHEMAS[type]` from contracts |
| import wizard | `FIELD_VALUE_SCHEMAS[type]` for column mapping |
| export · clipboard · filter chips | `fieldValueToText(field, value)` |

The two utilities in that list — `defaultFieldValue` and `fieldValueToText` —
live in `field/utils/` and are exhaustive switches over `FieldType` with
`assertNever` at the end. They are the sanctioned form of the branch: one file
each, inside the folder that is allowed to know about types, and adding a type
breaks them at compile time.

**Adding a field type** = one entry in `FIELD_TYPES`, one schema in
`valueSchemas.ts`, one operator list, one folder with `Display` + `Input`. Nothing
else changes. This is the whole leverage of the design — protect it.

**Never** write `if (field.type === 'SELECT')` outside the registry. If you find
yourself wanting to, the registry is missing a capability; add the capability.

### Table

TanStack Table 9 (headless) + TanStack Virtual for rows, with column
definitions *generated from metadata*:

```ts
const columns = useMemo(
  () =>
    visibleFields.map((field) =>
      columnHelper.accessor((row) => row[field.name], {
        id: field.name,
        header: field.label,
        size: getFieldTypeDefinition(field.type).defaultColumnWidth,
        cell: (info) => <RecordTableCell field={field} value={info.getValue()} />,
      }),
    ),
  [visibleFields],
);
```

Virtualisation is not optional: about 20,000 assets and about 16,000 SIM cards are live
counts from the system being replaced.

### Forms

TanStack Form with the contract schemas as validators:

```tsx
const form = useAppForm({
  defaultValues,
  validators: { onSubmit: buildRecordSchema(objectMetadata) },
  onSubmit: ({ value }) => updateRecord.mutate(value),
});
```

`buildRecordSchema` composes `FIELD_VALUE_SCHEMAS` entries for the object's
fields — client validation and server validation are then literally the same
object.

### Detail pages and relations

A relation is stored as a foreign key and **read as `{ id, label }`**. The
server resolves the label (one extra query per relation field, per page — not
per row), which is what lets a table cell, a filter chip and a picker all show
"Coral Sea Logistics Pty Ltd" without any of them knowing how to look a customer
up. Writes send the chip straight back; the server keeps the id and ignores the
label.

The inverse direction is not stored at all. `useInverseRelations` scans the
catalogue for fields pointing at the current object, so a customer page lists
its assets because `assets.customerId` exists — and a new object that references
customers appears there the moment its metadata row does.

How the page shows them follows from the relation's `onDelete`. A `CASCADE`
child exists only as part of its parent — a quotation's lines, a product's level
prices — so it is **owned**: the parent page renders it with the same
`RecordTable` the list screen uses, edited in place, ordered by its `position`
field when it has one, and "Add" opens the child's create form with the parent
(and the next position) already set and hidden. Everything else is a
five-row preview that links out to the filtered list. No per-object code
decides this; the catalogue already said it.

The forward direction gets the same treatment. A to-one relation whose target
is a business record (`menuGroup === 'records'` — a customer, a contract, an
asset, not a lookup like a price level) is drawn as a **linked record card**
under the fields: the target's label as a link, and up to six of its fields
taken from the target's default view, minus the label, the record number and
any field pointing back at the page. A subscription page therefore shows the
customer's status, email and address and the contract's dates without a
subscription-specific component; which fields appear is changed by editing the
customer's default view.

## UI layer

Two levels, copying Twenty's split:

- **`ui/`** — presentational only. No `useQuery`, no domain types, no knowledge
  of what a customer is. shadcn components land here and are then ours to edit.
- **`modules/*/components/`** — anything that fetches, mutates or knows the
  domain.

Grep test: a file in `ui/` that imports from `@/modules` or `@fleeterp/contracts`
is in the wrong folder.

### Overlays

One manager for modals, drawers, popovers and dropdowns, with a focus/escape
stack. Twenty has 59 files under its dropdown layout folder and 22 under its
modal layout folder for a reason: in a data-dense app you will have a dropdown
inside a modal opened from a table cell, and Escape must close exactly one of
them.

### Styling

Tailwind 4, three stylesheets, and no colour literal anywhere else:

| File | Holds |
| --- | --- |
| `styles/theme.css` | the palette, spacing scale, radius, fonts — light and dark |
| `styles/status-tokens.css` | the eight `SelectOption` tones |
| `styles/index.css` | `@theme inline`, mapping both onto Tailwind utility names |

The palette is carried over from **FleetTAB** so the two products look like one
family: the brand orange primary, the teal secondary, the eight status tones.

The accent is switchable. Every brand token — primary, ring, the sidebar's
highlight, three of the five chart colours — is written as a fixed lightness and
chroma at `--brand-hue`, so an accent is a hue and a chroma multiplier rather
than a palette of its own, and the contrast ratios those lightnesses were chosen
for hold whichever accent is picked. The multiplier is what the hue can carry in
sRGB: green at the orange's chroma is out of gamut, and a browser clipping it
back would drag the lightness with it. The six accents are `[data-accent='…']`
rules at the foot of `theme.css`; `modules/theme` writes the attribute onto
`<html>` and a test asserts the table there and the rules here still agree.
Light or dark and which accent are per-device preferences in localStorage, not
workspace data — Settings → Appearance says so on the panel.

The type and density scale is ours, and it is worth naming because every screen
inherits it:

| Token | Value | Why |
| --- | --- | --- |
| `--font-sans` | Inter / system UI sans | interface text. FleetTAB's monospace body costs about 15% more width per line, which a twelve-column table cannot spare |
| `--font-mono` | JetBrains Mono | record numbers, IMEIs, MSISDNs, amounts — anything compared character by character |
| body size | `0.875rem` (14px) | so `text-sm` is the default rather than an override |
| `--spacing` | `0.25rem` | Tailwind derives its whole spacing scale from this: `p-2` is 8px |
| `--radius` | `0.625rem` | |
| `--record-table-row-height` | `40px` | declared once; the virtualiser's estimate and the row's CSS height must not disagree, or long lists drift as you scroll |

The steps above 14px are 16px for section titles and 20px for page titles;
below it, 12px for column headers, field labels and hints. Three sizes and two
families — anything else on a screen is a mistake, not a decision.

Status colours are **semantic**, and there are eight of them:

```css
:root {
  --tone-active: oklch(0.49 0.15 142);   /* green  — in service */
  --tone-progress: oklch(0.51 0.11 240); /* blue   — mid-flight */
  --tone-pending: oklch(0.52 0.1 84);    /* amber  — waiting on someone */
  /* …danger, done, inactive, archived, neutral */
}
```

Not the usual success/warning/error triple, because an ERP status is not a
verdict: a job form that is `programmed` is neither succeeding nor failing. Light
and dark values are separate — one green readable on a near-black card is far too
light on a white one.

The API sends `tone: 'active'`; `ui/data-display/toneBadge.tsx` is the only place
that becomes a colour. The legacy habit of shipping
`"bg-green-700 dark:bg-green-600/10"` as part of the payload is not repeated.

## Global UI state

Zustand, and only for genuinely cross-cutting UI flags:

| Store | Holds |
| --- | --- |
| `commandMenuStore` | whether ⌘K is open |
| `sidePanelStore` | the record being previewed beside the list |
| `useThemeStore` | light / dark, persisted to `localStorage` |

Everything else: server data → Query, list state → URL, local widget state →
`useState`. If a value is about to go into a store, check first whether it
belongs in the URL.

## Conventions that matter here

- Named exports only; one export per file; PascalCase component files.
- Props types suffixed `Props`; no `React.FC`.
- Prefer event handlers to `useEffect`. An effect that syncs state after a click
  is a bug waiting for a double render.
- No `any`. `unknown` + a schema parse at the boundary.
- `isDefined(x)` over `!!x` — `0` and `''` are valid field values.

Full list: [06-conventions.md](06-conventions.md).
