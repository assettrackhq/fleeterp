# 4. Data and metadata

The core of the design. If only one document here survives, it should be this one.

## The idea

An entity is described by data, not by code:

```mermaid
flowchart LR
  OM["ObjectMetadata<br/>customer, asset, jobForm…"] --> FM["FieldMetadata[]<br/>name, label, type, options"]
  FM --> FT["FieldType<br/>closed union of 21"]
  FT --> REG["Field registry<br/>Display · Input · schema · operators"]
  OM --> V["View[]<br/>filters · sorts · visible fields · grouping"]
  REG --> UI["One table · one form · one detail page · one filter bar"]
  V --> UI
  OM --> SQL["Generic query builder<br/>RecordQuery → SQL"]
```

Three consequences:

1. Adding a business entity is adding metadata rows and a Drizzle table — no new
   screens, no new routes.
2. Adding a **field type** is the only thing that touches component code, and it
   touches exactly one folder.
3. The client and the server agree about types because they import the same
   file.

## `FieldType` — the closed set

Defined in `packages/contracts/src/field-types/FieldType.ts`:

```
TEXT · LONG_TEXT · NUMBER · CURRENCY · BOOLEAN · DATE · DATE_TIME · MONTH
SELECT · MULTI_SELECT · EMAIL · PHONE · LINK · UUID
IMEI · MSISDN
RELATION_TO_ONE · RELATION_TO_MANY
FILES · SIGNATURE · ADDRESS · JSON
```

22 types against Twenty's 25. Deliberate differences:

| Change | Reason |
| --- | --- |
| Dropped `ACTOR`, `TS_VECTOR`, `POSITION`, `MORPH_RELATION`, `RICH_TEXT` | Nothing in the FleetERP domain needs them. `ACTOR` is Twenty's "who did this" composite — our audit columns cover it. |
| Added `IMEI`, `MSISDN` | Device and SIM identifiers are validated in a dozen places across the legacy system, inconsistently. Making them types makes the validation single-sourced. |
| Added `MONTH` | A billing period is a month and a year — the legacy "Add Billing Period" control on all four sales documents. Stored as text `YYYY-MM`, which compares in calendar order as it stands; a `DATE` would invent a day nobody chose. |
| Added `SIGNATURE` | Job forms capture client and authorisation signatures as PNGs. It behaves differently enough from `FILES` to deserve its own display and input. |
| `EMAIL`/`PHONE` singular, not Twenty's plural `EMAILS`/`PHONES` | The multiplicity here is a real relation (`customer_contacts`), not a composite column. |

### Per type, three things

```ts
FIELD_VALUE_SCHEMAS[type]                  // zod — validation + TS type
FILTER_OPERATORS_BY_FIELD_TYPE[type]       // which operators the UI offers and the API accepts
FIELD_TYPE_REGISTRY[type]                  // Display, Input, column width, inline-editability
```

The first two are isomorphic (`packages/contracts`); the third is frontend-only.

Composite values are defined once:

```ts
currencyValueSchema = { amountMicros: int, currencyCode: string(3) }
addressValueSchema  = { line1, line2, city, state, postcode, country }
fileValueSchema     = { id, name, path, mimeType, sizeBytes }
```

`amountMicros` exists because the legacy system stores `price: 16.5` as a float
and multiplies it by `batch_qty` to get a total.

## `ObjectMetadata` / `FieldMetadata`

```ts
type ObjectMetadata = {
  id: string;
  nameSingular: string;          // 'customer'
  namePlural: string;            // 'customers' — this is the URL segment
  labelSingular: string;         // 'Customer'
  labelPlural: string;           // 'Customers'
  icon: string;
  isSystem: boolean;
  isActive: boolean;
  showInMenu: boolean;                // a child object is reached via its parent
  menuGroup: 'records' | 'masterData'; // the sidebar, or the Settings page
  menuParent: string | null;          // the collapsible node it nests under
  labelIdentifierFieldName: string;   // which field titles the record
  recordNumberPattern: string | null; // 'TP-C{seq:6}'
  fields: FieldMetadata[];
};

type FieldMetadata = {
  id: string;
  objectMetadataId: string;
  name: string;                  // column name and payload key
  label: string;
  type: FieldType;
  icon: string | null;
  isNullable: boolean;
  isUnique: boolean;
  isSystem: boolean;
  isReadOnly: boolean;
  isSearchable: boolean;         // the list screen's search box reads this
  defaultValue: unknown | null;
  options: SelectOption[] | null;       // SELECT / MULTI_SELECT
  relation: { targetObjectName; targetFieldName; onDelete } | null;
  position: number;
};
```

Two flags are worth naming, because both replace a hardcoded list:

- **`isSearchable`** is what the free-text search box filters on. Making a
  column searchable is a metadata row, not an edit to `recordService`.
- **`showInMenu`** is false for a child object — a customer's contacts have a
  list screen, a URL and an API like anything else, they just do not belong in
  the sidebar. The legacy system's equivalent is a menu tree in the frontend,
  which is how a module ends up reachable but invisible.
- **`labelIdentifierFieldName`** names the field that titles a record. Five
  screens ask that question — the detail header, the side panel, a board card, a
  related list and a browser tab — and all five go through `recordLabel(object,
  record, fallback)` in `modules/record/utils/`, so a record with a blank
  identifier falls back to something clickable rather than rendering an empty
  heading.
- **`menuParent`** is the label of the collapsible node an object hangs under —
  the four SIM objects share `'SIM cards'`, so the sidebar shows one branch that
  opens. It is a label rather than an object id because a branch is not an
  object: nothing navigates to it. A parent with a single member renders as a
  plain entry, so grouping never costs a click it does not earn.

**Field names and labels come from the legacy system, not from taste.**
The seed reproduces what the business already calls each column and each status, down to `Nonactive` rather than
`Inactive` and `Deactivate` rather than `Deactivated`. Renaming a status is a
data migration and a retraining exercise, so the time to not do it is now.

`recordNumberPattern` generalises the numbering scheme the legacy system already
runs (`TP-C000377`, `TP-A007222`, `TP-JBSRC005763`, `TP-SIMRV000028`). Today that
logic is scattered per controller; here it is one field and one generator.

### `SelectOption` — one shape, semantic colour

```ts
type SelectOption = {
  value: string;      // 'active'
  label: string;      // 'Active'
  tone: 'active' | 'inactive' | 'pending' | 'progress' | 'done' | 'danger' | 'archived' | 'neutral';
  position: number;
};
```

One shape, everywhere. The legacy system has three (`{value,label}`,
`{value,label,colors}`, `{id,name,colors}`) depending on the endpoint,
and ships Tailwind classes in the `colors` key.

## `View` — what replaces hardcoded tabs

```ts
type View = {
  id: string;
  objectMetadataId: string;
  name: string;                  // 'Open job forms'
  type: 'TABLE' | 'BOARD' | 'CALENDAR';
  position: number;
  isDefault: boolean;
  ownerId: string | null;        // null = shared with the workspace
  filters: ViewFilter[];
  sorts: ViewSort[];
  fields: ViewField[];           // visibility, order, width
  groupByFieldName: string | null;
};
```

The tab bar on a list screen is the object's views. The legacy equivalent is
`page.counters` — a fixed, server-hardcoded list per module. With views:

- Dispatch gets "Open job forms" (`status in [prepared, signed, programmed]`) as
  a first-class saved view rather than a hardcoded summary line.
- A user can save their own filter combination without a code change.
- `BOARD` and `CALENDAR` are reserved in the enum from day one even though only
  `TABLE` ships first — so adding kanban later is a renderer, not a migration.

## `RecordQuery` — one request shape

```ts
type RecordQuery = {
  objectName: string;
  filters: ViewFilter[];
  sorts: ViewSort[];
  search?: string;
  cursor?: string;
  limit: number;          // default 50, max 200
  groupByFieldName?: string;
};
```

The same object serialises into URL search params (frontend) and into an oRPC
input (backend). List screens, pickers, exports and scheduled reports all use it.

**Cursor, not offset.** The legacy system pages by `?page=N` over a 20,000-row
asset table; any edit during paging shifts the window and silently duplicates or
skips rows.

## Where data actually lives

The deliberate divergence from Twenty
([D10](01-decisions.md#d10--fixed-tables--a-metadata-catalogue-not-runtime-ddl)):

| Kind | Storage | Changed by | Example |
| --- | --- | --- | --- |
| Domain field | real Postgres column | a migration | `customer.businessName`, `jobForm.jobDate` |
| Select options | metadata rows | an admin at runtime | job form statuses, tint levels |
| Asset custom property | JSONB + metadata rows | an admin at runtime | `vehicleRefName`, `assetImei`, `simCardIccid` per asset type |
| Lookup catalogue | its own table + a catalogue object | a user at runtime | asset names, asset locations, customer divisions, SIM providers, SIM types, price levels, asset types, task types |

The metadata catalogue **describes** the tables; it does not create them.
Twenty's runtime-DDL approach costs ~3,500 files of workspace/ORM machinery and
buys per-tenant custom objects, which a single-vendor ERP does not need.

### Lookups are tables, select options are not

The line between the last two rows is worth stating, because both look like a
dropdown on the form.

A **select option** is a value with no life of its own: a job form is
`programmed`, and there is nothing else to know about `programmed`. It lives in
`field_metadata.options` and costs one row.

A **lookup** is a record: a SIM type has a provider and a price, an asset
location is a site people manage, a device model gets counted across the fleet.
Those are tables, each one an object in the catalogue with a record number, a
list screen, a picker and an API — reached through the same generic engine as
customers, because nothing about them needs code of its own.

The test is whether the thing has attributes, or whether anyone would ever ask
"how many". If it does or they would, it is a lookup. Storing it as text on the
record — which is what the legacy asset form's "Old Sub Company:" line is a
fossil of — means "Atrack AL300" and "ATrack AL-300" are two different fleets.

Price levels, asset types and task types began as select options and moved
across once the third audit showed their attributes: a task type carries a
form-number prefix and whether it involves an asset, and a price level has a
price per product. The per-level prices are a child object, `product-prices`,
under the product; the default level's price stays on the product itself, so
the list can sort by it (migration 0024 moved the rows, 0025 dropped the old
columns).

### The asset property case

The legacy system already does this, and it is the one place to keep:
`asset_field_templates` define per-`asset_type` fields, values live in an
`asset_properties` row keyed polymorphically (`assetable_type` + `context`), and
a job form stores immutable `old_asset_properties` / `new_asset_properties`
snapshots against the same table.

v2 keeps the model, fixes the typing:

- `data_type` becomes a real `FieldType` (the legacy `sim_card_provider_id` is
  declared `text` but rendered as a dropdown).
- The value lives in JSONB validated by `FIELD_VALUE_SCHEMAS[type]` rather than
  as loose text.
- The `context` discriminator (`master` vs job-form snapshot) survives, because
  the snapshot semantics are genuinely useful: a completed job form is a legal
  record of what the device looked like at that moment.

## Migration from the legacy schema

The corrections to apply while moving data:

| Legacy | v2 |
| --- | --- |
| SIM↔asset joined by IMEI string | real `simCardId` FK, backfilled by IMEI once |
| `customers.xxx_contacts` JSON blob | dropped; `customer_contacts` is already authoritative |
| `asset_properties.xxxsim_provider` | dropped; `asset.simProviderId` → `sim_card_provider` is authoritative |
| `asset_name` / `asset_location` / `sim_card_type` as text on the record | foreign keys into the five lookup tables |
| `customer_no` in two formats (`TP-C000377` and `30289603`) | `recordNumber` generated; legacy value kept as `externalRef` |
| `price` float | `amountMicros` integer + `currencyCode` |
| `type` meaning both status and discriminator on customers | two fields, named for what they are |
| Tracking/tinting in one wide `job_forms` table | one object, variant-specific field sets via metadata |
| Tailwind classes in `colors` | `tone` token |
