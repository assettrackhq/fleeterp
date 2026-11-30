# FleetERP — technology stack

The technology FleetERP is built on, and the documents that explain how it fits
together. The versions below match the workspace `package.json` files, which are
the source of truth.

The reference architecture we borrow from is
[Twenty](https://github.com/twentyhq/twenty).

## The one-line version

> A **metadata-driven** record engine on **Vite + React 19 + TanStack**, talking
> to a **Hono + oRPC + Drizzle + Postgres** API with **Better Auth**, sharing one
> set of **zod** schemas between them.

"Minimum code, maximum effect" is not achieved by picking small libraries. It is
achieved by writing *one* table, *one* form, *one* filter bar and *one* detail
page, and describing the 20+ business entities as data. That is the single
decision this whole document serves.

## Frontend

| Concern | Choice | Version |
| --- | --- | --- |
| Build | Vite | 8.4.0 |
| Language | TypeScript 7 (native `tsc`) | 7.0.2 |
| UI runtime | React | 19.3.1 |
| Routing + URL state | TanStack Router | 1.170.46 |
| Server state | TanStack Query | 5.108.4 |
| Tables | TanStack Table | 9.3.1 |
| Forms | TanStack Form | 1.33.5 |
| Virtualisation | TanStack Virtual | 3.14.28 |
| Styling | Tailwind CSS | 4.3.5 |
| Components | shadcn/ui on `radix-ui` | 1.8.1 |
| Icons | lucide-react | 1.83.0 |
| Command palette | cmdk | 1.1.1 |
| Toasts | sonner | 2.0.8 |
| Drag & drop | @dnd-kit/core + sortable | 6.3.1 / 10.0.0 |
| Global UI state | Zustand | 5.1.0 |
| Schemas | zod | 4.6.7 |
| Dates | date-fns | 4.4.0 |

## Backend

| Concern | Choice | Version |
| --- | --- | --- |
| HTTP | Hono | 4.13.23 |
| API layer | oRPC (`@orpc/server`, `/client`, `/tanstack-query`, `/openapi`) | 1.16.7 |
| ORM | Drizzle ORM / Kit | 0.45.4 / 0.31.11 |
| Database | PostgreSQL | 17 |
| Auth | Better Auth (+ organization, admin, twoFactor) | 1.7.28 |
| Jobs | BullMQ on Redis | 6.7.10 |
| Logging | pino | 10.4.0 |
| Runtime | Node | 24 LTS |

## Tooling

| Concern | Choice | Version |
| --- | --- | --- |
| Package manager | pnpm | 12.4.1 |
| Task runner | Turborepo | 2.11.13 |
| Lint + format | Biome | 2.6.9 |
| Dead code + unused deps | knip | 6.49.0 |
| Workspace consistency | sherif | 1.13.0 |
| Git hooks | lefthook | 2.2.4 |
| Unit tests | Vitest | 5.1.2 |
| E2E | Playwright | 1.63.0 |
| Bundling (API) | tsdown | 0.23.7 |


## Documents

| File | Contents |
| --- | --- |
| [01-decisions.md](01-decisions.md) | Why each choice, and what was rejected |
| [02-frontend.md](02-frontend.md) | Frontend patterns and the code you actually write |
| [03-backend.md](03-backend.md) | API layer, modules, the generic record service |
| [04-data-and-metadata.md](04-data-and-metadata.md) | The metadata engine — the core of the design |
| [05-auth-rbac-tenancy.md](05-auth-rbac-tenancy.md) | Better Auth, workspaces, permissions |
| [06-conventions.md](06-conventions.md) | Naming, file structure, code style |
| [07-tooling-and-ci.md](07-tooling-and-ci.md) | Monorepo, scripts, testing, CI |
