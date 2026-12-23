# 1. Decisions

Each entry: what was chosen, why, and what was rejected. Written so that a year
from now the reasoning survives even if the conclusion does not.

## How to use this log

Read this log before changing architecture, product scope, product identity or
development conventions. Add an entry when the principal settles a decision;
record its status, date, approver, reason and rejected alternatives in at most
15 lines. Never delete a changed decision: mark it **Replaced by D…** and keep
its history. If a business question is unanswered, open an issue with the
question instead of guessing an answer.

## Index

| Number | Decision | Status |
| --- | --- | --- |
| D1 | Metadata-driven record engine, not hand-built CRUD screens | Active |
| D2 | An explicit escape hatch for bespoke screens | Active |
| D3 | REST-ish RPC with oRPC, not GraphQL | Active |
| D4 | Vite SPA and a separate API, not TanStack Start | Active |
| D5 | TanStack Router for routing and list state | Active |
| D6 | TanStack Query as the only server-state store | Active |
| D7 | Tailwind 4 and shadcn/ui, not a component dependency | Active |
| D8 | Semantic status tokens, never CSS classes over the wire | Active |
| D9 | Drizzle, not Prisma or TypeORM | Active |
| D10 | Fixed tables and a metadata catalogue, not runtime DDL | Active |
| D11 | Better Auth for identity, workspaces and roles | Active |
| D12 | One zod schema per concept, shared both ways | Active |
| D13 | TypeScript 7, the native compiler | Active |
| D14 | pnpm and Turborepo, not Nx | Active |
| D15 | FleetERP is a standalone add-on for integrators | Active |
| D16 | Routly code and design may be reused | Active |
| D17 | The FleetERP name, logo and public demo stay | Active |
| D18 | Interface translation is postponed | Active |
| D19 | Development follows the rules established in #5 | Active |

---

## D1 — Metadata-driven record engine, not 20 hand-built CRUD screens

**Decision.** Business entities are described as data (`ObjectMetadata` +
`FieldMetadata`), and one generic set of screens renders all of them: list,
detail, create, filter, sort, picker, import, export, print.

**Why.** This is the entire reason to look at Twenty. Twenty ships 2,351 files
under `object-record` and gets *every* CRM object from them. The legacy system
already discovered the same idea — its `/v1/{module}` engine with three shared
React pages, and its `asset_field_templates` EAV — but only applied it halfway:
job forms, customers and assets each still have bespoke pages.

Concretely, for FleetERP: customers, assets, asset types, asset names, asset
locations, task types, price levels, SIM cards, SIM types, SIM providers, SIM
receive/activation/deactivation batches, users, roles — 20+ entities — are one
implementation, not 20.

**Rejected.** One folder per entity with its own table and form. Honest, fast
for entity #1, and by entity #8 every bug fix has to be applied eight times.
The legacy system is the proof: the customer, asset and job-form list screens
all drifted apart and now render status tabs three different ways.

**Cost, stated plainly.** A generic engine is harder to build than the first
three screens and harder to debug. It also tempts you into making *everything*
generic. The escape hatch is D2.

---

## D2 — An explicit escape hatch for bespoke screens

**Decision.** `modules/domains/*` holds screens that are genuinely
entity-specific, and they are allowed to bypass the engine entirely.

**Why.** The job-form wizard — three steps, 26 checklist toggles, an old/new
asset swap, a signature pad — is not a CRUD form and will never be one. Trying
to express it as metadata would cost more than writing it by hand twice.
Twenty does the same: `workflow` (781 files) and `settings` (1,647) sit outside
`object-record`.

**Rule of thumb.** If the screen can be described by "list of fields, some
filters, some actions", it belongs to the engine. If it has its own workflow,
it belongs in `domains/`.

---

## D3 — REST-ish RPC (oRPC), not GraphQL

**Decision.** oRPC: procedures defined once on the server with zod schemas;
the client imports the router *type* and gets a typed client plus TanStack Query
options. OpenAPI is generated from the same definitions for third-party use.

**Why.** Twenty uses GraphQL and pays for it: a codegen step, generated
directories checked into the repo (`generated/`, `generated-metadata/`,
`generated-admin/`), Apollo's cache normalisation, and a schema that must be
regenerated on every metadata change. For a single first-party client that is
overhead with no payoff. oRPC gives end-to-end type safety with *zero* codegen —
the type flows through the monorepo — and still emits an OpenAPI document for
the Wialon-side integrations and any future mobile client.

**Rejected.**
- **GraphQL.** The cost above, for an app with exactly one consumer today.
- **tRPC 11.18.** Equivalent type safety, but no first-class OpenAPI output;
  oRPC's contract-first mode and OpenAPI generation matter because this system
  will have to talk to Wialon and to carrier systems.
- **Plain REST + hand-written fetchers.** Types drift the first busy week.

**Watch out.** oRPC is younger than tRPC. The mitigation is that the contract
lives in `packages/contracts` as plain zod — if oRPC has to be replaced, the
schemas and the router shape survive; only the transport is rewritten.

---

## D4 — Vite SPA + separate API, not TanStack Start

**Decision.** `apps/web` is a client-rendered SPA; `apps/api` is a standalone
Hono service.

**Why.** This is an internal ERP behind a login — there is no SEO, no
first-paint-sensitive landing page, no anonymous traffic. SSR buys nothing and
costs a coupled deployment. Keeping the API standalone also means the field
technicians' future mobile app, the Wialon integration and the carrier
webhooks all talk to the same service the web app does.

**Rejected.** **TanStack Start 1.168** — genuinely the "Vite + TanStack" answer
and a good one for public-facing apps. Revisit if a customer-facing portal
(job-form status lookup, asset audit self-service) ever appears; the router,
query and form code ports across unchanged.

---

## D5 — TanStack Router for routing *and* list state

**Decision.** Search params are typed and validated by zod at the route level.
Filters, sorts, search text, cursor and the active view all live in the URL.

**Why.** The legacy system got this right by accident and it is worth keeping
deliberately: `/v1/customer?filter[global]=ACME&filter[status]=active&sort=business_name`
is a shareable, bookmarkable, back-button-correct view. TanStack Router makes
that type-safe, so a filter shape can't drift between the link that produces it
and the loader that consumes it.

**Rejected.** React Router 7 (Twenty is still on v6) — fine, but no typed search
params, which is exactly the feature that carries this design. `nuqs` — would be
needed *on top of* React Router; unnecessary here.

---

## D6 — TanStack Query as the only server-state store

**Decision.** No Redux, no global data store. Server data lives in Query;
URL state lives in the router; the handful of genuinely global UI flags
(command menu open, side panel target, modal stack) live in small Zustand
stores.

**Why.** Twenty needs Jotai because Apollo's cache doesn't own the record
lifecycle for them — they have `record-store`, `context-store`, and 72 files of
state utilities under `ui/utilities/state`. Query + URL covers that surface for
us without an atom layer.

**Rejected.** Jotai/Recoil-style atoms everywhere. Powerful, and the main source
of "where does this value come from" in a large React codebase.

---

## D7 — Tailwind 4 + shadcn/ui, not a component dependency

**Decision.** Components are generated into `apps/web/src/ui` by
`npx shadcn add` and then owned by us, built on `radix-ui` primitives.

**Why.** An ERP needs heavy customisation of exactly the components a library
locks down: table cells, dropdowns, pickers. Owning the source is cheaper than
fighting a theme API. Twenty reached the same place by writing `twenty-ui` from
scratch (≈200 components) — shadcn gets us there without those first six months.

**Rejected.**
- **Base UI 1.0.0-rc.0** — the spiritual successor to Radix, but still an RC on
  the day of this decision. Revisit at 1.0 stable.
- **MUI / Mantine / AntD** — batteries included, and every deviation from their
  design system is a fight.
- **Emotion / Linaria (Twenty's choice)** — runtime or build-time CSS-in-JS.
  Tailwind 4 is faster to write and has no runtime.

---

## D8 — Semantic status tokens, never CSS classes over the wire

**Decision.** The API returns `tone: 'active'`. The client maps tone → colour.

**Why.** The legacy system ships Tailwind class strings as data
(`"bg-green-700 dark:bg-green-600/10"`).
Restyling becomes a data migration; a Tailwind upgrade invalidates the database.

---

## D9 — Drizzle, not Prisma or TypeORM

**Decision.** Drizzle ORM with `postgres.js`, migrations via drizzle-kit.

**Why.** The generic record service has to *build queries dynamically* — an
arbitrary set of filters and sorts over an arbitrary object. Drizzle is SQL with
types, so a dynamic query builder is ordinary code. Its schema is plain
TypeScript, so `drizzle-zod` derives contracts from it rather than duplicating
them.

**Rejected.**
- **Prisma.** Excellent DX for static queries; its dynamic-filter story means
  either `$queryRaw` (losing the types) or contorted `where` object building.
- **TypeORM (Twenty's choice).** Twenty needs it for a reason that doesn't apply
  to us: they create real Postgres tables per workspace at runtime, which needs
  a full runtime metadata/ORM layer (`twenty-orm`, 209 files;
  `workspace-manager`, 1,081). See D10.

---

## D10 — Fixed tables + a metadata catalogue, not runtime DDL

**Decision.** Tables are declared in Drizzle and migrated normally. The metadata
catalogue *describes* those tables to the UI; it does not create them. Only
genuinely user-extensible fields (the asset custom properties the legacy system
already has) go in a JSONB column.

**Why.** This is the biggest deliberate divergence from Twenty. Twenty lets any
user create an object or field at runtime, so it must generate schema and
migrate a live database per workspace — hence ~1,300 files of workspace and ORM
machinery. FleetERP is a single-vendor product with a known domain. We want
Twenty's *UI* payoff (one engine renders everything) without its *backend* cost.

**The split.**

| Kind of field | Lives in | Changed by |
| --- | --- | --- |
| Domain fields (customer name, asset IMEI, job date) | real columns | a migration |
| Select options (statuses, tint levels) | metadata rows | an admin, at runtime |
| Lookups with attributes (task types, price levels, SIM types) | their own tables + catalogue objects | a user, at runtime |
| Asset custom properties per asset type | JSONB + metadata rows | an admin, at runtime |

If per-tenant custom objects are ever genuinely required, revisit — but do it
knowing it is the expensive half of Twenty.

---

## D11 — Better Auth for identity, workspaces and roles

**Decision.** Better Auth 1.7.4 with the `organization`, `admin` and
`twoFactor` plugins. A workspace *is* an organization.

**Why.** Users, roles, permissions, tenants, sessions and password reset are
the part of a business system most often got subtly wrong when hand-rolled. Better Auth gives sessions, invitations, membership, org switching,
2FA and an access-control model out of the box, with the schema in our own
Postgres. Its `activeOrganizationId` on the session is the tenant key every
query scopes by — so tenancy is enforced by a value the client cannot set.

**Rejected.** Auth.js/NextAuth (weak multi-tenancy story), Clerk/WorkOS
(hosted; this is an on-premise-capable ERP for a customer in PNG with imperfect
connectivity), and rolling our own again.

---

## D12 — One zod schema per concept, shared both ways

**Decision.** `packages/contracts` holds zod schemas. The API validates input
with them, the database types are derived from them or checked against them, and
TanStack Form validates with the same objects.

**Why.** This is where "minimum code" actually comes from: a field added to a
schema propagates to the form, the API validation, the TypeScript types and the
OpenAPI document without a second edit.

---

## D13 — TypeScript 7 (the native compiler)

**Decision.** TypeScript 7.0.2, the native-port compiler, released 2026-07-08.

**Why.** Order-of-magnitude faster typecheck matters in a monorepo where the
router's inferred types are large. Twenty already runs the native port in its own
verification commands.

**Watch out.** It is a young compiler. TypeScript 7 ships the native port *as*
`tsc` — there is no separate `tsgo` binary once you are on 7.x. If a
diagnostic looks wrong, cross-check with `tsc` before believing it.

---

## D14 — pnpm + Turborepo, not Nx

**Decision.** pnpm workspaces with Turborepo.

**Why.** Twenty uses Nx and its AGENTS.md is half a list of Nx cache gotchas
("Nx caching can serve a stale pass"). Turborepo does the 90% we need — task
graph, caching, parallelism — with a config file you can read in one screen.

---

## D15 — FleetERP is a standalone add-on for integrators

**Status.** Accepted 2026-12-23 by the principal.

**Decision.** FleetERP is a standalone add-on for tracking integrators. Direct
integration with other products is not planned.

**Why.** This keeps a clear product boundary around the integrator's ERP
workflows rather than coupling FleetERP to another product.

**Rejected.** Direct product integrations and making FleetERP dependent on
another product to provide its ERP workflows. This replaces the deferred
Wialon integration recorded below.

---

## D16 — Routly code and design may be reused

**Status.** Accepted 2026-12-23 by the principal.

**Decision.** Code and design from the public Routly repository may be reused
under the rules in #3 and #4, adapted to FleetERP.

**Why.** Reusing suitable existing work avoids solving the same implementation
and interface problems again.

**Rejected.** A shared package or local-checkout dependency, and copying code
that the change does not need.

---

## D17 — The FleetERP name, logo and public demo stay

**Status.** Accepted 2026-12-23 by the principal.

**Decision.** Keep the FleetERP name and logo, and keep the public demo.

**Why.** The standalone product retains its established identity and public
demonstration.

**Rejected.** Renaming or rebranding FleetERP, replacing its logo, or removing
the public demo.

---

## D18 — Interface translation is postponed

**Status.** Accepted 2026-12-23 by the principal.

**Decision.** Keep the interface in English for now and postpone translation.

**Why.** FleetERP currently operates in English in PNG; an unused translation
pipeline is not worth its maintenance cost.

**Rejected.** Building and maintaining interface translations now. This does
not rule out translation when there is a concrete need.

---

## D19 — Development follows the rules established in #5

**Status.** Accepted 2026-12-23 by the principal.

**Decision.** Keep one development ruleset in `AGENTS.md`, linked from
`CONTRIBUTING.md`; use plain commit sentences, a 350-line source-file limit,
and release-time changelogs. FleetERP retains its existing architecture.

**Why.** One Routly-aligned ruleset avoids contradictions without replacing
FleetERP's metadata engine, oRPC, workspace scoping or integer money rules.

**Rejected.** Conflicting rules across documents, commit-prefix requirements,
per-pull-request changelog edits and adopting Routly's architecture wholesale.

---

## Deferred, deliberately

| Thing | Why not now |
| --- | --- |
| i18n (Lingui) | FleetERP operates in English in PNG. The `t()` wrapper is cheap to add later; the translation pipeline is not cheap to maintain unused. |
| Realtime / subscriptions | Twenty has SSE for live record updates. Add when two users actually collide; a 30s `staleTime` covers dispatch work today. |
| Offline / PWA | Real requirement for field technicians on PNG connectivity, but it shapes the whole data layer. Design it as a project, not as a checkbox. |
| Kanban + calendar views | The `View.type` enum reserves `BOARD` and `CALENDAR` from day one; only `TABLE` is implemented first. |
| Wialon integration — **Replaced by D15** | The parent directory says `Wialon-apps` and the business is GPS tracking, so an integration is likely. `apps/api/src/modules/` is where it lands — as its own module, not as fields on `asset`. D15 replaces this expectation: direct integration with other products is not planned. |
