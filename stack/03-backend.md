# 3. Backend

Hono 4 · oRPC 1.15 · Drizzle 0.45 · PostgreSQL 17 · Better Auth 1.7 ·
BullMQ · Node 24.

## Layout

```
apps/api/src/
├── index.ts          Hono app: CORS, auth routes, /rpc, /files, /print, /health
├── router/           oRPC procedures — the API surface
│   ├── base.ts       pub / protectedProcedure / requirePermission
│   ├── context.ts    RequestContext, AuthedContext
│   └── index.ts      the root router; its type is the client's contract
├── metadata/         object catalogue + the generic query builder
├── modules/          business logic: job-form · sim-card · sales · print · report · attachment · workspace
├── db/               drizzle schema, migrations, seed
├── auth/             Better Auth instance + plugins
├── jobs/             BullMQ queues and workers
└── lib/              env, logger, mailer, crypto, format
```

A module owns a schema slice, service functions and a router. Modules import
each other's **service exports only** — never each other's internals. That rule
is what keeps a 2,000-file backend navigable; Twenty enforces the same boundary
with NestJS modules, we enforce it with imports and review.

## The API surface

oRPC procedures. The client imports `AppRouter` as a **type** — no codegen, no
generated directory, nothing to keep in sync:

```ts
// apps/api/src/router/index.ts
export const router = {
  metadata: metadataRouter,
  records: recordsRouter,
  views: viewsRouter,
  customer: customerRouter,
  asset: assetRouter,
  jobForm: jobFormRouter,
  simCard: simCardRouter,
};

export type AppRouter = typeof router;
```

A procedure:

```ts
export const listRecords = protectedProcedure
  .use(requirePermission('record.read'))
  .input(recordQuerySchema)
  .output(recordPageSchema)
  .handler(async ({ input, context }) =>
    recordService.list({ ...input, workspaceId: context.workspaceId }),
  );
```

Three things are true of every procedure by construction:

1. **Input is validated** by a zod schema from `packages/contracts` — the same
   object the frontend form uses.
2. **`workspaceId` comes from the session**, never from the input. A client
   cannot ask for another tenant's rows because there is no parameter to ask
   with. Tenant isolation does not depend on every handler remembering it.
3. **Permission is declared**, not remembered. `requirePermission()` is
   middleware on the procedure, so a route cannot be added without one — hiding a
   menu entry is never what stands between a user and a route.

The HTTP surface currently serves the first-party web client. No OpenAPI
document or other public API specification is generated or served; third-party
API support requires a separate implementation.

## The generic record service

One service answers every list screen, picker and export. It turns a
`RecordQuery` into SQL against whichever table the object metadata points at.

```ts
const list = async ({ objectName, filters, sorts, search, cursor, limit, workspaceId }) => {
  const object = await metadataService.getObject(objectName);
  const table = getTable(object.tableName);

  const conditions = [
    eq(table.workspaceId, workspaceId),
    isNull(table.deletedAt),
    ...filters.map((filter) => buildCondition(object, table, filter)),
    ...(search !== undefined ? [buildSearchCondition(object, table, search)] : []),
    ...(cursor !== undefined ? [buildCursorCondition(table, cursor)] : []),
  ];

  // …orderBy from sorts, limit + 1 to detect the next page
};
```

`buildCondition` is where the field-type registry pays off on the server too:

```ts
const buildCondition = (object, table, filter) => {
  const field = getField(object, filter.fieldName);

  assertOperatorAllowed(field.type, filter.operator);  // contracts, shared with the UI

  const value = FIELD_VALUE_SCHEMAS[field.type].parse(filter.value);

  return OPERATOR_BUILDERS[filter.operator](table[field.name], value);
};
```

An operator the filter dropdown cannot offer is an operator the API rejects,
because both read `FILTER_OPERATORS_BY_FIELD_TYPE` from the same file.

**Always** `workspaceId` and `deletedAt` in the base conditions. They live in
one helper — `scopeConditions(object, workspaceId)` in `metadata/objectTable.ts`
— so a forgotten clause is impossible rather than merely unlikely. That file is
also where a field name becomes a column: `selectionFor` builds a SELECT of the
object's declared columns and nothing else, which is why a picker cannot return
a column the metadata never mentioned.

The rest of `metadata/` is one responsibility per file, and each of them is
reached from both the read and the write path:

| File | Answers |
| --- | --- |
| `objectTable.ts` | which columns, which tenant, which rows are alive |
| `filterBuilder.ts` · `filterValues.ts` | a `ViewFilter` as SQL, and what its value means |
| `recordService.ts` · `recordPicker.ts` | list, get, and search for a relation |
| `relationLabels.ts` · `wireRow.ts` | what a row looks like on the wire |
| `recordValues.ts` · `recordNumbering.ts` · `recordRules.ts` | what a write is allowed to be |
| `recordWriteRow.ts` · `recordDiff.ts` · `activityService.ts` | what a write returns and what it leaves behind |

The catalogue itself is read once per request. `lib/requestCache.ts` holds an
`AsyncLocalStorage` map installed by one middleware in `index.ts`, and
`metadataService.listObjects` memoises into it — so a list screen that resolves
an object, two relation targets and a view costs one catalogue query instead of
four. It is scoped to the request rather than given a TTL on purpose: an
administrator who renames a field sees it on the next request, not in a minute.

### On the way out

Two passes run on every row before it leaves the server, both in
`apps/api/src/metadata/`:

- **`resolveRelations`** turns each foreign key into `{ id, label }`, with one
  query per relation field per page — never one per row. The targets are read
  through `scopeConditions` too, so a chip cannot carry a label out of another
  workspace.
- **`toWireRow`** serialises `Date` columns to ISO 8601: `DATE` as `2026-09-15`,
  `DATE_TIME` with the time. The wire format is then the same string the field's
  value schema validates on the way back in.

## The write path

`create`, `update` and `delete` are generic for the same reason the read path
is, and their validation is metadata-driven rather than schema-driven: *which*
fields exist is a row in `field_metadata`, so no static schema can describe a
write to an arbitrary object.

```ts
const parseValues = (object, values) => {
  for (const [name, value] of Object.entries(values)) {
    const field = getField(object, name);        // unknown field → 400

    if (!isWritable(field)) throw new ORPCError('BAD_REQUEST', { … });
    if (isBlank(value) && !field.isNullable) throw new ORPCError('BAD_REQUEST', { … });

    const result = FIELD_VALUE_SCHEMAS[field.type].safeParse(
      unwrapRelation(field, value),
    );
    // …error carries `data.field`, so the form shows it on the right input
  }
};
```

Three rules hold here:

- **The same schema validates both sides.** The form and the handler read one
  `FIELD_VALUE_SCHEMAS` entry, so a client-side rule cannot drift from the
  server-side one.
- **Every error names its field.** `data: { field }` is what lets a create
  dialog put the message under the input instead of in a toast.
- **Delete is soft.** `deletedAt` is stamped and every read filters it out, so a
  document that references the record keeps working.

Record numbers (`TP-C000377`) are generated from the object's
`recordNumberPattern` in one place, `metadata/recordNumbering.ts`. Reading the
highest existing number and writing the next one is a race, so both happen
inside a transaction holding `pg_advisory_xact_lock` keyed on the workspace and
the table: two concurrent creates queue rather than collide. Posting a SIM batch
reserves a whole block under the same lock, because three hundred rows must not
be three hundred round trips racing each other.

### Rules metadata cannot express

A status column is metadata; "a signed job form may go back to prepared, but a
completed one may not move at all" is not. Those live in
`apps/api/src/metadata/recordRules.ts`, a registry keyed by object name that the
generic mutation service consults — so the write path stays one code path and
does not grow an `if (object.namePlural === 'job-forms')`:

```ts
const RULES: Record<string, RecordRules> = { 'job-forms': jobFormRules };

// recordMutationService.update, for every object:
const stamped = getRecordRules(object.namePlural)?.beforeUpdate?.({
  object, current, values, context,
}) ?? {};
```

The hook receives the caller's permissions along with the values, because the
allowed transition set depends on who is asking:
`prepared → completed` is a 400 for everyone, `→ completed` at all is a 403
without `jobForm.complete`, and editing a completed form is a 409. The columns
it returns (`completedAt`) are merged into the same UPDATE.

### A filter value is not the value in the column

`filterBuilder.ts` resolves every comparison against the type metadata says the
field is, and that resolution is load-bearing in three ways:

| Field type | What the wire carries | What the comparison uses |
| --- | --- | --- |
| `DATE` | `2026-06-30` | the whole day — `[00:00:00, 23:59:59.999]` |
| `DATE_TIME` | an ISO instant | a `Date` |
| `MONTH` | `2026-10` | the same text — the column is `text`, and `YYYY-MM` sorts in calendar order |
| `CURRENCY` | `{ amountMicros, currencyCode }` | `(price ->> 'amountMicros')::numeric` |

A date crosses the wire as a string, and handing that string to a `timestamptz`
column makes the driver call `.toISOString()` on it — which is why every date
filter used to be a 500 rather than a result.

The day range is the second half of it. A `DATE` field means a day while the
column stores a moment, so each bound is resolved twice — once at the start of
its day, once at the end — and each operator takes the edge that keeps it
inclusive of what was asked: `lte 30 June` includes the 30th, `gt 30 June`
starts on the 1st of July, and `is 30 June` is a range rather than an equality
test. The partition is exact: on the demo data, `lte` returns 153 and `gt`
returns 27 of 180.

## Read models

Three schemas per object, not one, so a list endpoint cannot return more than
the list shows:

| Schema | Used by | Contains |
| --- | --- | --- |
| `customerListSchema` | list screens | display columns only |
| `customerPickerSchema` | relation pickers | id, label, one or two hints |
| `customerDetailSchema` | detail page | everything the user may edit |

A field in the detail schema does not automatically appear in the list schema.
That is the point.

## Database

Drizzle with `postgres`, snake_case in the database and camelCase in
TypeScript (`casing: 'snake_case'` handles the translation).

Shared column sets are declared once so a table cannot omit them:

```ts
export const tenantColumns = { workspaceId: uuid().notNull() };

export const auditColumns = {
  createdAt: timestamp({ withTimezone: true }).notNull().default(sql`now()`),
  createdBy: uuid(),
  updatedAt: timestamp({ withTimezone: true }).notNull().default(sql`now()`).$onUpdate(() => new Date()),
  updatedBy: uuid(),
  deletedAt: timestamp({ withTimezone: true }),
  deletedBy: uuid(),
};
```

Rules:

- **Soft delete everywhere** (`deletedAt`), matching the legacy system, which
  soft-deletes and relies on it (asset types 7–11 are soft-deleted and still
  referenced by historical rows).
- **Money in minor units.** `amountMicros: integer` + `currencyCode`. Never a
  float. The legacy `price: 16.5` is a float today.
- **Every FK is a real FK.** The legacy SIM↔asset link is an IMEI string
  comparison; v2 has
  `simCardId` on the asset, with the IMEI kept as a display field.
- **Indexes with the query.** A filterable field gets an index in the same PR
  that makes it filterable.
- **Every index that serves a read is partial** — `where deleted_at is null`,
  the shared `liveRows` predicate. `scopeConditions()` puts that predicate on
  every read, so a partial index is usable by all of them while carrying only
  the rows somebody can query.
- **Search is a trigram index.** An `isSearchable` field gets
  `gin (column gin_trgm_ops)`, which is what makes the `ilike '%term%'` the
  search box emits indexable; the planner folds the per-column indexes into one
  BitmapOr. `searchIndexes.test.ts` fails if a searchable field has none, so the
  metadata and the indexes cannot drift apart.
- **A moment is stored to the millisecond** (`instant()`), not the microsecond
  Postgres offers. A JavaScript `Date` cannot hold more, so a value read back is
  already truncated — and a keyset cursor built from it would name a boundary
  slightly before the row it came from, and read that row again.
- **A cursor is `(sort value, id)`.** The sort value is not a key: rows share a
  status, and a batch written in one statement shares its timestamp exactly. The
  id is what makes the pair a total order, and every ORDER BY that reads a cursor
  sorts on the same pair, nulls pinned last in both directions.
- **Migrations are generated** (`pnpm db:generate`) and never hand-edited.

### Where custom fields live

Per [decision D10](01-decisions.md#d10--fixed-tables--a-metadata-catalogue-not-runtime-ddl):
domain fields are real columns; only the asset custom properties (which the
legacy system already models as EAV per asset type) live in a JSONB column with
a GIN index, described by metadata rows.

## Auth

Better Auth owns its own routes; everything else is oRPC:

```ts
app.on(['GET', 'POST'], '/api/auth/*', (c) => auth.handler(c.req.raw));
```

Plugins: `organization` (workspace = organization, with membership and
invitations), `admin`, `twoFactor`. Details in
[05-auth-rbac-tenancy.md](05-auth-rbac-tenancy.md).

## Background jobs

BullMQ on Redis, workers in `apps/api/src/jobs/`. What moves off the request
path:

| Queue | Jobs |
| --- | --- |
| `mail` | carrier activation/deactivation requests, job form to customer, invoices |
| `report` | scheduled report delivery |
| `export` | Excel/CSV beyond what a request can build (see Exports) |
| `batch` | reserved for work that outgrows a request |

The legacy system does all of this synchronously inside the HTTP request, which
is why posting a 300-SIM batch is a page that hangs.

What is written today is the `mail` queue and the nightly `billing` queue;
`report`, `export` and `batch` are named here and not declared in code, because
a queue nothing adds to is a Redis connection held open to prove a point. A
carrier request is queued *inside* the transaction that marks the batch
`emailed`, so a queue that is down leaves the batch in `request` rather than
marking sent something nothing sent. A mail is tried three times with a growing
pause between tries, and only when the last one fails is whoever queued it told
— in their notification feed, not a log nobody reads.

A mail job describes its attachment instead of carrying it — `{ kind:
'document' }` for the record's PDF, `{ kind: 'records', query }` for a list as
the export button would produce it — and the worker builds it as it sends
(`jobs/mailAttachments.ts`). Queuing stays cheap, a job stays small in Redis,
and the file shows the record as it stands when the mail goes. A carrier
request attaches its SIMs this way, as a CSV.

SIM receive posting turned out not to need a queue: it is one `INSERT … VALUES`
of `batch_qty` rows under one advisory lock, which is milliseconds for a
300-SIM batch rather than the 300 statements the legacy page issues.

## Files

Two plain HTTP routes rather than procedures, because a file is a stream and a
content type: `POST /files` takes multipart and returns the `FileValue` a
`FILES` or `SIGNATURE` field stores, and `GET /files/:id` serves it. Both
resolve the session through the same function the oRPC middleware uses, so the
two paths cannot disagree about who is calling.

An upload writes a row in `attachment` and the bytes through a storage driver.
The row is what makes serving a file an authorisation decision: the id is looked
up **scoped to the caller's workspace**, so another tenant's id is a 404 and not
a file. The value stored on the record is `/files/<id>` — an API path, not a
filesystem path — so changing driver does not rewrite every record that points
at a file.

The bytes go through `modules/file-storage`, one `write`/`read` interface with
two drivers picked from `STORAGE_DRIVER` at boot — Twenty's file-storage split.
`local` writes under `STORAGE_LOCAL_PATH`; `s3` talks to a bucket, on AWS or on
MinIO / R2 through `S3_ENDPOINT` (path-style), signing with aws4fetch rather
than carrying the AWS SDK for two calls. Keys are `<workspaceId>/<fileId>`.
The environment parser is a union over the driver, so `s3` without a bucket
refuses to boot instead of failing at the first upload.

## Printed documents

`GET /print/{objectName}/{recordId}` answers `application/pdf`, inline, named
`invoice-TP-INV000001.pdf` — the route the legacy system serves as
`/v1/action/{module}/print/{id}`. It is a plain route for the reason files are:
a browser tab opens a `GET`, not an RPC envelope.

`modules/print` is the infrastructure and owns no document. `pdf.ts` wraps
pdfmake with the four standard Helvetica faces and refuses every URL and local
path — a template cannot make the server fetch anything. `letterhead.ts` builds
the blocks every page shares (the company from the profile, the addressee, the
numbered disclaimer, the bank), and `recordSheet.ts` prints any record from its
metadata. What a document *says* belongs to the module that owns it:
`modules/sales/print/` lays out the quotation, invoice and credit note,
`modules/job-form/print.ts` the job form. `printLayouts.ts` collects them the
way `metadata/recordRules.ts` collects rules, typed against
`PRINTABLE_OBJECTS` in the contracts — so the client offers Print on exactly the
objects the server renders, and a missing layout does not compile.

Who may print is the same list: reading the record always, plus a capability
where printing is a verb of its own (`jobForm.print`). E-mailing a document
(`print.email`) queues a `mail` job with a `document` attachment; the worker renders
the PDF when it sends, so the request answers as soon as the job is accepted.

## Reports

A report is the list screen's counterpart for a question no one object
answers: two procedures (`reports.list`, `reports.run`) and one web screen serve
every report, the way `$objectSlug` serves every object. The server sends a
report's columns as field metadata, so the client renders one it has never
heard of.

`modules/report` is the engine and the registry. A column either borrows an
existing field — a status keeps its options and tones, a rename renames the
report — or is **computed**: an aging bucket, a count, a month, typed as a
field type the client already renders, with an id derived from its name so it
is stable across runs. A report pages by keyset like a list does
(`keysetPage` in `metadata/cursor.ts`).

What a report *asks* belongs to the module that owns the data, as a printed
document does: `modules/sales/reports/` holds the finance reports,
`modules/report` the fleet ones. Each can name a permission beyond
`report.read` — the finance reports ask for `invoices:read` — and a report the
caller may not run is neither listed in the sidebar nor answered.

## Exports

`exports.records` and `exports.report` answer with a file — oRPC carries a
`File` like any other result, so an export is a procedure with a permission
gate like every other one, not a route of its own. `modules/export` walks the
same paged read the screen uses to the end and writes an Excel workbook
(`write-excel-file`) or a CSV. What a value *is* in a cell — a number, an
amount, a date or text — is `metadata/fieldCell.ts`, beside `fieldText`, which
keeps field-type knowledge in the metadata layer.

It is synchronous, up to 50,000 rows — the whole legacy asset table twice
over. The `export` queue is for the day something has to be larger than that.

## Notifications

Each member's feed (`notification`, `modules/notification`) is the legacy
header bell. The module that owns an event decides who hears about it: named
users (`notify`), or everyone whose roles grant a permission — the people who
can act on it — less whoever caused it (`notifyHolders`, resolved from roles
when it happens). Both write through the caller's transaction, so a write that
rolls back tells nobody. What raises one is decided by the module that owns the event.

The feed is read and cleared through `notifications.list`, `markRead` and
`dismiss`, gated on `notification.read` — held by every member, like
`metadata.read`, because a person's own feed is membership rather than a grant.
The client asks once a minute; a server push is the upgrade if a minute ever
matters.

## Secrets

Workspace SMTP credentials are encrypted at rest with
`CREDENTIALS_ENCRYPTION_KEY` and are **write-only over the API** — no read
schema includes the password field. A stored mail password is never sent back to
the browser, in any shape.

Three things carry that, and the order matters:

| Where | What it does |
| --- | --- |
| `packages/contracts/src/domains/workspace.ts` | `emailAccountSchema` has no password field. There is no shape the value could be returned in, so no handler can leak it by accident. |
| `lib/crypto.ts` | AES-256-GCM, key derived from `CREDENTIALS_ENCRYPTION_KEY`. Output is `iv.tag.ciphertext`, self-contained, so key rotation is a re-encrypt pass and not a schema change. |
| `router/workspace.ts` | The credential procedures require `workspace.manageCredentials`, not `workspace.read` — reading the company profile and reading who the mail goes out as are different questions. |

`decryptSecret` has exactly one caller: `lib/mailer.ts`, which runs in the
worker process. The password is decrypted to open an SMTP connection and never
crosses back into a request handler — there is still no read schema it could be
returned in. In the UI the password input is always blank —
submitting it blank keeps the stored value, so changing a port does not require
re-typing a password nobody can read.

## Errors and logging

- `ORPCError` with a code (`UNAUTHORIZED`, `FORBIDDEN`, `NOT_FOUND`,
  `BAD_REQUEST`, `CONFLICT`). The client maps codes to UI, never parses messages.
- pino, JSON in production, `pino-pretty` in development. Every log line carries
  `requestId`, `workspaceId`, `userId`.
- Validation failures return field-keyed errors so TanStack Form can display
  them inline without translation.
