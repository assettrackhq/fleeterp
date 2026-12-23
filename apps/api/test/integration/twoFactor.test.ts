import { symmetricDecrypt } from 'better-auth/crypto';
import { eq } from 'drizzle-orm';
import { afterEach, expect, test } from 'vitest';

import { createPasswordAccount } from '#/auth/accounts';
import { auth } from '#/auth/auth';
import { resolveAuthContext } from '#/auth/session';
import { db } from '#/db/client';
import { member, organization, twoFactor, user } from '#/db/schema/auth';
import { role as roleTable } from '#/db/schema/role';
import { env } from '#/lib/env';
import { ADMIN_ROLE_KEY } from '#/modules/role/defaultRoles';
import { dropTestWorkspace } from '../helpers/workspace';

const workspaces: string[] = [];
const users: string[] = [];

const requestCookies = (response: Response) =>
  response.headers
    .getSetCookie()
    .map((cookie) => cookie.split(';')[0])
    .join('; ');

afterEach(async () => {
  for (const workspaceId of workspaces.splice(0)) {
    await dropTestWorkspace(workspaceId);
    await db.delete(organization).where(eq(organization.id, workspaceId));
  }
  for (const userId of users.splice(0)) {
    await db.delete(user).where(eq(user.id, userId));
  }
});

/** Enroll through Better Auth's real endpoints, not by editing user.twoFactorEnabled. */
test.each([ADMIN_ROLE_KEY, 'technician'])(
  'enforces the required two-factor lifecycle for %s',
  async (role) => {
    const workspaceId = crypto.randomUUID();
    workspaces.push(workspaceId);
    const email = `two-factor-${role}@issue54.test`;
    const password = 'correct horse battery staple';
    const account = await createPasswordAccount({
      email,
      name: role,
      password,
    });
    users.push(account.id);

    await db.insert(organization).values({
      id: workspaceId,
      name: workspaceId,
      slug: workspaceId,
    });
    // Authentication needs its role, not the unrelated business catalogue.
    await db.insert(roleTable).values({
      workspaceId,
      key: role,
      label: role,
      hasFullAccess: role === ADMIN_ROLE_KEY,
    });
    await db.insert(member).values({
      id: `${role}-${workspaceId}`,
      organizationId: workspaceId,
      userId: account.id,
      role,
    });

    const response = await auth.api.signInEmail({
      body: { email, password },
      asResponse: true,
    });
    expect(response.status).toBe(200);
    const cookie = requestCookies(response);
    let headers = new Headers({ cookie });

    if (role === ADMIN_ROLE_KEY) {
      const restricted = await resolveAuthContext(headers);
      expect(restricted?.requiresTwoFactor).toBe(true);
      expect(restricted?.permissions.size).toBe(0);
    }

    const enrollment = await auth.api.enableTwoFactor({
      body: { password },
      headers,
    });
    if (enrollment.method !== 'totp') {
      throw new Error('Expected TOTP enrollment');
    }
    expect(enrollment.totpURI).toContain('secret=');
    const enrollmentSecret = await db.query.twoFactor.findFirst({
      where: eq(twoFactor.userId, account.id),
    });
    const secret = await symmetricDecrypt({
      key: env.BETTER_AUTH_SECRET,
      data: enrollmentSecret?.secret ?? '',
    });
    const { code } = await auth.api.generateTOTP({ body: { secret } });
    const verification = await auth.api.verifyTOTP({
      body: { code },
      headers,
      asResponse: true,
    });
    expect(verification.status).toBe(200);
    expect(requestCookies(verification)).toBeTruthy();
    headers = new Headers({
      cookie: requestCookies(verification),
    });

    const challenge = await auth.api.signInEmail({
      body: { email, password },
      asResponse: true,
    });
    expect(await challenge.json()).toMatchObject({ twoFactorRedirect: true });

    if (role === ADMIN_ROLE_KEY) {
      const unrestricted = await resolveAuthContext(headers);
      expect(unrestricted?.requiresTwoFactor).toBe(false);
      expect(unrestricted?.permissions.has('workspace.manageRoles')).toBe(true);
      await expect(
        auth.api.disableTwoFactor({ body: { password }, headers }),
      ).rejects.toMatchObject({ statusCode: 403 });
    } else {
      await expect(
        auth.api.disableTwoFactor({ body: { password }, headers }),
      ).resolves.toMatchObject({ status: true });
    }
  },
  30_000,
);
