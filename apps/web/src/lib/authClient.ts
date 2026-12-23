import {
  organizationClient,
  twoFactorClient,
} from 'better-auth/client/plugins';
import { createAuthClient } from 'better-auth/react';

import { apiUrl } from './apiUrl';

export const authClient = createAuthClient({
  // An empty URL lets Better Auth resolve the current browser origin.
  baseURL: apiUrl('') || undefined,
  plugins: [organizationClient(), twoFactorClient()],
});

export const { signIn, signOut, useSession } = authClient;

/** Empty; the demo build (`src/demo/authClient.ts`) fills in its account. */
export const signInDefaults = { email: '', password: '' };

/**
 * Route guards run before anything is rendered, so an unreachable API would
 * otherwise blank the screen with "Failed to fetch" instead of showing the
 * login form. A network failure is not a session — treat it as signed out and
 * let the login page say so.
 */
export const getSessionOrNull = async () => {
  try {
    const { data } = await authClient.getSession();

    return data;
  } catch {
    return null;
  }
};
