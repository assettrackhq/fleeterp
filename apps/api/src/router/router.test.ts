import { type AnyProcedure, call, isProcedure, ORPCError } from '@orpc/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { router } from './index';

/**
 * Calls every procedure in the router the way a request would, rather than
 * inspecting how it was built.
 *
 * A screen hidden only by the menu is still reachable by anyone who types the
 * URL. Here the gate is a middleware on the procedure, and this proves each one
 * refuses before its handler runs — including a procedure added after this test
 * was written. Counting middlewares would not: any second middleware, a logger
 * or a rate limit, would pass for a permission check.
 *
 * The session is the boundary: who the caller is comes from Better Auth, and
 * what this test is about is what the router does with the answer.
 */
const { resolveAuthContext } = vi.hoisted(() => ({
  resolveAuthContext: vi.fn(),
}));

vi.mock('#/auth/session', () => ({ resolveAuthContext }));

const walk = (
  node: Record<string, unknown>,
  path: string[] = [],
): [string, AnyProcedure][] =>
  Object.entries(node).flatMap(([key, value]) => {
    if (isProcedure(value)) return [[[...path, key].join('.'), value]];

    if (typeof value === 'object' && value !== null) {
      return walk(value as Record<string, unknown>, [...path, key]);
    }

    return [];
  });

// `session.get` is what tells a client which permissions it holds, so it cannot
// itself require one. It is the only procedure allowed to stop at the session
// check, and naming it here is what makes adding a second one deliberate.
const SESSION_ONLY = new Set(['session.get']);

const procedures = walk(router);

/** Where the call stopped: the error it was refused with. */
const refusal = async (procedure: AnyProcedure) => {
  const error = await call(procedure, undefined, {
    context: { headers: new Headers() },
  }).catch((thrown: unknown) => thrown);

  expect(error).toBeInstanceOf(ORPCError);

  return error as ORPCError<string, unknown>;
};

describe('the router', () => {
  beforeEach(() => {
    resolveAuthContext.mockReset();
  });

  // Without this, an empty walk would make both tables below pass vacuously.
  it('exposes procedures at all', () => {
    expect(procedures.length).toBeGreaterThan(10);
  });

  it.each(procedures)(
    '%s refuses a caller with no session',
    async (_path, procedure) => {
      resolveAuthContext.mockResolvedValue(null);

      expect((await refusal(procedure)).code).toBe('UNAUTHORIZED');
    },
  );

  it.each(procedures.filter(([path]) => !SESSION_ONLY.has(path)))(
    '%s refuses a session that holds no permission',
    async (_path, procedure) => {
      resolveAuthContext.mockResolvedValue({
        userId: 'user',
        workspaceId: 'workspace',
        permissions: new Set<string>(),
        session: { session: {}, user: { id: 'user' } },
      });

      const error = await refusal(procedure);

      // The gate's own message: a service-level guard also says FORBIDDEN,
      // but only after the handler has started reading.
      expect(error.code).toBe('FORBIDDEN');
      expect(error.message).toMatch(/^Missing /);
    },
  );

  // Record access is per object, and the object is only known once the input
  // is read: holding one object's permission must not open another's.
  it('refuses a record read on an object the caller holds nothing for', async () => {
    resolveAuthContext.mockResolvedValue({
      userId: 'user',
      workspaceId: 'workspace',
      permissions: new Set(['metadata.read', 'assets:read']),
      session: { session: {}, user: { id: 'user' } },
    });

    const error = await call(
      router.records.list,
      { objectName: 'invoices' },
      { context: { headers: new Headers() } },
    ).catch((thrown: unknown) => thrown);

    expect(error).toBeInstanceOf(ORPCError);
    expect((error as ORPCError<string, unknown>).message).toBe(
      'Missing invoices:read',
    );
  });

  it('requires the extra update permission to replace CSV duplicates', async () => {
    resolveAuthContext.mockResolvedValue({
      userId: 'user',
      workspaceId: 'workspace',
      permissions: new Set(['metadata.read', 'customers:create']),
      session: { session: {}, user: { id: 'user' } },
    });

    const error = await call(
      router.imports.run,
      {
        objectName: 'customers',
        fileName: 'customers.csv',
        csv: 'Customer number,Business name\nCUSTOMER-1,Example',
        duplicateMode: 'update',
      },
      { context: { headers: new Headers() } },
    ).catch((thrown: unknown) => thrown);

    expect(error).toBeInstanceOf(ORPCError);
    expect((error as ORPCError<string, unknown>).message).toBe(
      'Missing customers:update',
    );
  });

  // What happens with a session that holds some permissions but not the one
  // asked for is asserted end to end in test/integration/rules.test.ts, where a
  // caller holding `jobForm.changeStatus` but not `jobForm.complete` is refused
  // the completion — the gate and the rule in the same path a request takes.
});
