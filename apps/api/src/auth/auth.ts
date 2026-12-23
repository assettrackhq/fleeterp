import { randomUUID } from 'node:crypto';

import { betterAuth } from 'better-auth';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import { organization, twoFactor } from 'better-auth/plugins';
import { and, asc, eq, isNull } from 'drizzle-orm';

import { db } from '#/db/client';
import { member } from '#/db/schema/auth';
import { env } from '#/lib/env';

import { createAuthStorage } from './rateLimitStorage';
import { preventAdministratorDisable } from './twoFactor';

export const auth = betterAuth({
  database: drizzleAdapter(db, { provider: 'pg' }),
  secret: env.BETTER_AUTH_SECRET,
  baseURL: env.BETTER_AUTH_URL,
  trustedOrigins: [env.WEB_ORIGIN],
  emailAndPassword: {
    enabled: true,
    // Accounts are created by an administrator, as in the legacy system.
    disableSignUp: true,
  },
  session: {
    expiresIn: 60 * 60 * 24 * 7,
    cookieCache: { enabled: true, maxAge: 60 * 5 },
    // Keep PostgreSQL authoritative while Better Auth maintains its own cache.
    storeSessionInDatabase: true,
  },
  databaseHooks: {
    session: {
      create: {
        // Every query is scoped by `session.activeOrganizationId`, so a session
        // without one can read nothing. Pick the user's oldest active
        // membership at sign-in; switching workspaces later overwrites it.
        // Someone with no active membership anywhere is not signed in at all:
        // there is nothing a session could show them.
        before: async (session) => {
          const [membership] = await db
            .select({ organizationId: member.organizationId })
            .from(member)
            .where(
              and(
                eq(member.userId, session.userId),
                isNull(member.deactivatedAt),
              ),
            )
            .orderBy(asc(member.createdAt))
            .limit(1);

          if (membership === undefined) return false;

          return {
            data: {
              ...session,
              activeOrganizationId: membership.organizationId,
            },
          };
        },
      },
    },
  },
  secondaryStorage: createAuthStorage(),
  rateLimit: {
    enabled: process.env.AUTH_RATE_LIMIT !== 'off',
    storage: 'secondary-storage',
    customRules: { '/sign-in/email': { window: 60, max: 10 } },
  },
  advanced: {
    ipAddress: {
      // The bundled nginx always replaces X-Real-IP with the connected peer,
      // whether it fronts the API directly or sits behind Caddy. Trying this
      // before the forwarded chain means a client's spoofed X-Forwarded-For
      // cannot merge every user into one limit or evade their own.
      ipAddressHeaders: ['x-real-ip', 'x-forwarded-for'],
    },
    database: {
      // Better Auth's own ids are text, but `organization.id` becomes the
      // `workspaceId` on every domain row and `user.id` becomes `createdBy` —
      // both of which are `uuid` columns. Generating uuids here keeps the two
      // halves of the schema joinable. The built-in "uuid" mode defers to the
      // database default, which our text primary keys do not have.
      generateId: () => randomUUID(),
    },
  },
  hooks: {
    before: preventAdministratorDisable,
  },
  // Membership, roles and workspaces are written by the members and workspace
  // services, which check this app's own permissions and keep its invariants
  // (the last administrator, deactivation). Better Auth's own write endpoints
  // know only its built-in owner/admin/member roles and would bypass both, so
  // they are switched off; the reads the client uses stay.
  disabledPaths: [
    '/organization/create',
    '/organization/update',
    '/organization/delete',
    '/organization/invite-member',
    '/organization/accept-invitation',
    '/organization/reject-invitation',
    '/organization/cancel-invitation',
    '/organization/remove-member',
    '/organization/update-member-role',
    '/organization/leave',
    '/organization/create-role',
    '/organization/update-role',
    '/organization/delete-role',
    '/organization/create-team',
    '/organization/update-team',
    '/organization/remove-team',
    '/organization/add-team-member',
    '/organization/remove-team-member',
  ],
  plugins: [
    // Workspace = organization. Gives membership, invitations and the
    // active-organization session field that scopes every query.
    organization({
      teams: { enabled: true },
      allowUserToCreateOrganization: false,
      schema: {
        member: {
          additionalFields: {
            // Written by the members service, never by a client.
            deactivatedAt: { type: 'date', required: false, input: false },
          },
        },
      },
    }),
    twoFactor(),
  ],
});

export type Session = typeof auth.$Infer.Session;
