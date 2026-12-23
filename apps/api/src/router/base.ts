import {
  type Permission,
  type RecordAction,
  recordPermission,
} from '@fleeterp/contracts';
import { ORPCError, os } from '@orpc/server';

import { resolveAuthContext } from '#/auth/session';
import type { AuthedContext, RequestContext } from './context';

export const pub = os.$context<RequestContext>();

export const authed = pub.middleware(async ({ context, next }) => {
  const resolved = await resolveAuthContext(context.headers);

  if (resolved === null || resolved.session === null) {
    throw new ORPCError('UNAUTHORIZED');
  }

  return next({
    context: {
      ...context,
      session: resolved.session.session,
      user: resolved.session.user,
      workspaceId: resolved.workspaceId,
      permissions: resolved.permissions,
      requiresTwoFactor: resolved.requiresTwoFactor,
    } satisfies AuthedContext,
  });
});

export const protectedProcedure = pub.use(authed);

// The gates below run after `authed` and read what it resolved. Built on the
// authed context rather than on `authed` itself, so a procedure resolves the
// session once and not once per gate.
const gate = os.$context<AuthedContext>();

const refuse = (permission: string) =>
  new ORPCError('FORBIDDEN', { message: `Missing ${permission}` });

/**
 * Declarative permission gate. Every procedure carries one, so a route cannot
 * be added without deciding who may call it. Hiding a menu entry is never what
 * stands between a user and a route.
 */
export const requirePermission = (permission: Permission) =>
  gate.middleware(({ context, next }) => {
    if (!context.permissions.has(permission)) throw refuse(permission);

    return next();
  });

/** For a read two screens share, such as the role list. */
export const requireAnyPermission = (...permissions: Permission[]) =>
  gate.middleware(({ context, next }) => {
    if (
      !permissions.some((permission) => context.permissions.has(permission))
    ) {
      throw refuse(permissions.join(' or '));
    }

    return next();
  });

/**
 * The per-object gate for the generic record procedures, fed the object name
 * from the validated input: `.use(requireRecordPermission('update'), (input) =>
 * input.objectName)`. An object that does not exist is refused the same way as
 * one the caller may not touch, so the answer says nothing about which it was.
 */
export const requireRecordPermission = (action: RecordAction) =>
  gate.middleware(({ context, next }, objectName: string) => {
    const permission = recordPermission(objectName, action);

    if (!context.permissions.has(permission)) throw refuse(permission);

    return next();
  });
