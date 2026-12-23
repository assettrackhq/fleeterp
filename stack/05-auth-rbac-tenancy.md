# 5. Auth, RBAC and tenancy

Better Auth 1.7 with the `organization` and `twoFactor` plugins.

## Why not hand-rolled

Identity, sessions, tenants, roles and permissions are where a hand-rolled
system most often goes wrong: a credential sent back to the browser, a route
reachable because the *menu* was filtered instead of the route guarded, another
tenant's data in an option list.

Better Auth supplies sessions, password reset, invitations, membership,
organisation switching, 2FA and an access-control model, with the schema in our
own Postgres and no third-party service in the request path — which matters for
an ERP that must be able to run on-premise in Papua New Guinea.

## Workspace = organization

```ts
export const auth = betterAuth({
  database: drizzleAdapter(db, { provider: 'pg' }),
  emailAndPassword: {
    enabled: true,
    disableSignUp: true,     // accounts are created by an administrator
  },
  session: {
    expiresIn: 60 * 60 * 24 * 7,
    cookieCache: { enabled: true, maxAge: 60 * 5 },
  },
  plugins: [
    organization({ teams: { enabled: true } }),
    twoFactor(),
  ],
});
```

`disableSignUp` matches the legacy system's reality: it compiled a register
screen into its bundle but gave it no route. Being explicit is better than
being accidentally correct.

`teams` maps onto the depot/branch structure a multi-site operation will want
(Port Moresby, Lae, Tabubil), without inventing a second grouping concept.

## Tenancy — one rule

> `workspaceId` comes from `session.activeOrganizationId`. It is never an input
> parameter.

```ts
export const authed = pub.middleware(async ({ context, next }) => {
  const session = await auth.api.getSession({ headers: context.headers });

  if (session === null) throw new ORPCError('UNAUTHORIZED');

  const workspaceId = session.session.activeOrganizationId;

  if (workspaceId == null) {
    throw new ORPCError('FORBIDDEN', { message: 'No active workspace' });
  }

  return next({ context: { ...context, workspaceId, user: session.user, /* … */ } });
});
```

Because there is no parameter to tamper with, cross-tenant access is not
something a reviewer has to catch — it has no expression in the API.

Two supporting rules:

- Generic record reads and writes go through
  `scopeConditions(object, workspaceId)`, which adds
  `eq(table.workspaceId, …)` and `isNull(table.deletedAt)`. Hand-written
  service queries apply the same tenant and live-row predicates directly.
- Workspace choices come from Better Auth's current-user organization
  endpoints. Record option lists use the same tenant-scoped reads as the main
  list; there is no platform-admin bypass.

## Permissions

Two kinds, as in Twenty, both listed in `packages/contracts/src/domains/permissions.ts`
so the API checks the strings the role editor renders:

- **Record access, per object** — `job-forms:update`, `invoices:read`: the four
  actions `read · create · update · delete` on one object's records. The legacy
  system has the same thing as `module.index/show/create/update/destroy`, one
  row per module per verb (307 rows); here it is a matrix.
- **Capabilities** — verbs a record edit cannot express, in the legacy
  `<resource>.<action>` shape: `jobForm.complete`, `sales.post`, `simCard.post`,
  `report.read`, `workspace.manageRoles`. Each moves money, stock or someone
  else's work, so it is granted separately from the edit.

`metadata.read` is held by every active member: without the catalogue no screen
renders, so it is membership rather than a grant.

### Roles

A workspace's roles are rows (`role`, `role_object_permission`), edited in
Settings → Roles:

| Column | Meaning |
| --- | --- |
| `recordActions` | the default for every object (Twenty's `canReadAllObjectRecords` …) |
| `role_object_permission.actions` | the whole action set for one object, replacing the default in either direction |
| `permissions` | capabilities |
| `hasFullAccess` | Admin: everything, including objects and capabilities added later; not editable |

A member holds roles by key in Better Auth's `member.role` (comma-separated), so
several roles add up. `resolveAuthContext` reads the member's roles on every
request and spells record access out per object (`effectivePermissions`), so a
check anywhere is one set lookup and a deactivation or a role change takes
effect on the next request.

The seeded roles are Admin plus the six the legacy system names; what the six
grant is v2's assumption.

### Enforcement

Server-side, declared on the procedure:

```ts
// a capability
export const post = protectedProcedure
  .use(requirePermission('sales.post'))
  .input(invoiceActionSchema)
  .handler(/* … */);

// record access: the object name comes from the validated input
export const update = recordProcedure
  .input(recordUpdateSchema)
  .use(requireRecordPermission('update'), (input) => input.objectName)
  .handler(/* … */);
```

Client-side, for hiding what the user cannot do:

```tsx
const canPost = usePermission('sales.post');
const { canCreate, canDelete } = useRecordPermissions(object.namePlural);
const objects = useReadableObjects(); // menu, search, related lists
```

The client check is a courtesy. The server check is the control.

**A route without a permission gate should not pass review.** The only
exceptions are `session.get` and `health`; `router.test.ts` calls every
procedure to prove it.

### Members

Settings → Members is the legacy user list, scoped to the workspace: an
administrator creates the account with a password (sign-up stays off), assigns
roles, changes the password, and deactivates. Deactivation is per membership
(`member.deactivatedAt`), not a ban on the account, which may belong to another
workspace. Three writes are refused because they are valid on their face and
leave the workspace worse off: removing the last active Admin, deactivating
yourself, and changing the name or password of an account that also belongs to
another workspace.

### Status transitions are a permission, not a UI state

The legacy system gets this right and it is worth naming explicitly: the job
form status dropdown returns only `prepared`, `signed`, `programmed` to the
support role — `completed` is *filtered out of the options payload server-side*,
not merely hidden in the UI. Keep that: the allowed-transition set is computed
from the user's permissions and returned with the record.

`jobForm.complete` is the transition that writes the form's asset edits back to
the asset master, so it is a distinct permission from `changeStatus`.

## Credentials at rest

Workspace SMTP accounts (seven per workspace, one per message type) are:

- encrypted with `CREDENTIALS_ENCRYPTION_KEY` before insert,
- **absent from every read schema** — there is no API shape that can return a
  password,
- write-only in the UI: a blank "set new password" input, never a populated one,
- gated behind `workspace.manageCredentials`.

So a stored password cannot reach a page, a payload or a form by accident.

Implemented in `router/workspace.ts` (the gate), `lib/crypto.ts` (AES-256-GCM)
and `packages/contracts/src/domains/workspace.ts` (the read schema that has no
field for a password). The list screen shows `hasPassword: true` and nothing
else — the strongest statement the API can make about a credential.

## Sessions and 2FA

- Cookie sessions, 7-day expiry, 5-minute cookie cache so ordinary navigation
  does not hit the database.
- `twoFactor()` provides authenticator-based TOTP and recovery codes. Setup
  asks for the account password and a code from the authenticator, then shows
  the recovery codes once. Later sign-ins ask for a six-digit code after the
  email and password succeed.
- TOTP is optional for ordinary members and required for roles holding
  `workspace.manageCredentials` or `workspace.manageRoles`.
  `resolveAuthContext` checks the current roles and enrollment on every
  request. Until an administrator enrolls, business permissions are empty and
  a non-dismissible setup gate opens; `session.get` and Better Auth's
  enrollment endpoints remain available so the account can complete setup.
- Administrators whose roles require TOTP cannot disable it. Ordinary members
  can opt out.
- A password reset revokes all of the account's sessions. Deactivation revokes
  the account's sessions for that workspace. Role changes take effect on the
  next request because roles are read every time.
