import {
  organizationClient,
  twoFactorClient,
} from 'better-auth/client/plugins';
import { createAuthClient } from 'better-auth/react';

export const authClient = createAuthClient({
  baseURL: import.meta.env.VITE_API_URL,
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
