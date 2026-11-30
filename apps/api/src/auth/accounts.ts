import { auth } from './auth';

/**
 * The two account writes an administrator makes on someone else's behalf.
 * Both go through Better Auth's internal adapter, so the password is hashed
 * and stored exactly as a sign-in expects to find it.
 *
 * Self-registration is off (`disableSignUp`), so the members service and the
 * bootstrap script come here instead.
 */
export const createPasswordAccount = async (input: {
  email: string;
  name: string;
  password: string;
}): Promise<{ id: string }> => {
  const ctx = await auth.$context;
  const user = await ctx.internalAdapter.createUser(
    {
      email: input.email,
      name: input.name,
      emailVerified: true,
    },
    // The provisioning source feeds Better Auth's `validateUserInfo` hook.
    { method: 'email-password' },
  );

  await ctx.internalAdapter.linkAccount({
    userId: user.id,
    providerId: 'credential',
    accountId: user.id,
    password: await ctx.password.hash(input.password),
  });

  return user;
};

/** Replaces the password and signs the account out everywhere. */
export const resetAccountPassword = async (
  userId: string,
  password: string,
): Promise<void> => {
  const ctx = await auth.$context;

  await ctx.internalAdapter.updatePassword(
    userId,
    await ctx.password.hash(password),
  );
  await ctx.internalAdapter.deleteUserSessions(userId);
};
