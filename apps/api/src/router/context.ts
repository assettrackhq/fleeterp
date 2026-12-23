import type { Session } from '#/auth/auth';
import type { WriteContext } from '#/metadata/recordRules';

// Every procedure receives this. workspaceId comes from the session's active
// organization — it is never taken from the request body, so a client cannot
// ask for another tenant's rows.
export type RequestContext = {
  headers: Headers;
};

export type AuthedContext = RequestContext & {
  session: Session['session'];
  user: Session['user'];
  workspaceId: string;
  permissions: ReadonlySet<string>;
  requiresTwoFactor: boolean;
};

/**
 * Who is writing, as the services want it. It travels with every write because
 * a business rule may depend on the caller's permissions and not only on the
 * values — and because the service, not the router, is what a job calls.
 */
export const toWriteContext = (context: AuthedContext): WriteContext => ({
  workspaceId: context.workspaceId,
  userId: context.user.id,
  permissions: context.permissions,
});
