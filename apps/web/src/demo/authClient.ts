import { DEMO_ACCOUNT } from '@fleeterp/api/demo';
import { useQuery } from '@tanstack/react-query';

import { demoServer } from './demoServer';

/**
 * Stands in for lib/authClient.ts in the demo build. Better Auth's client
 * speaks cookies over the network; in the demo the session lives in the page
 * (`@fleeterp/api/demo`), so these are the same calls made to it directly.
 */
export const authClient = {
  getSession: async () => ({ data: await demoServer().getSession() }),
  signIn: {
    email: async ({ email, password }: { email: string; password: string }) =>
      (await demoServer().signIn(email, password))
        ? { error: null }
        : { error: { message: 'Those credentials did not work' } },
  },
  signOut: () => demoServer().signOut(),
  useActiveOrganization: () =>
    useQuery({
      queryKey: ['demo', 'activeOrganization'],
      queryFn: () => demoServer().getActiveOrganization(),
    }),
};

export const { signIn, signOut } = authClient;

export const getSessionOrNull = async () =>
  (await authClient.getSession()).data;

/** The demo account is printed on the page, so the form starts filled in. */
export const signInDefaults = {
  email: DEMO_ACCOUNT.email,
  password: DEMO_ACCOUNT.password,
};
