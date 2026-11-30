import './shims/nodeBuffer';

import { DEMO_ACCOUNT, DEMO_API_ORIGIN } from './credentials';
import { openDemoDatabase } from './database';

export { DEMO_ACCOUNT, DEMO_API_ORIGIN };

/**
 * The API, running in the page for the public demo.
 *
 * The routes, the procedures, the permission gates and Better Auth are the
 * production ones; only what a browser cannot host is swapped, at build time,
 * by the demo build (apps/web/demoBuild.ts): Postgres becomes PGlite, and the
 * queue, the file store and the logger become the stand-ins in `shims/`.
 *
 * The one thing that cannot pass through as it does over the network is the
 * session cookie: a browser drops `Cookie` from a Request and `Set-Cookie` from
 * a Response made in script. So the cookie jar lives here, sign-in and
 * sign-out go through Better Auth's server API, which hands its headers back
 * as data, and every other request is given the jar's cookies before the app
 * sees it.
 */
export const startDemoServer = async (snapshot: Blob) => {
  await openDemoDatabase(snapshot);

  // Only now: importing them opens the database client.
  const [{ app }, { auth }] = await Promise.all([
    import('#/app'),
    import('#/auth/auth'),
  ]);

  const jar = new Map<string, string>();

  const withCookies = (headers: HeadersInit = {}): Headers => {
    const result = new Headers(headers);

    if (jar.size > 0) {
      result.set(
        'cookie',
        [...jar].map(([name, value]) => `${name}=${value}`).join('; '),
      );
    }

    return result;
  };

  const remember = (headers: Headers) => {
    for (const cookie of headers.getSetCookie()) {
      const [pair = ''] = cookie.split(';');
      const separator = pair.indexOf('=');
      const name = pair.slice(0, separator).trim();
      const value = pair.slice(separator + 1);

      if (value === '' || /max-age=0/i.test(cookie)) jar.delete(name);
      else jar.set(name, value);
    }
  };

  return {
    fetch: (request: Request): Promise<Response> => {
      // A standalone Headers object keeps a `cookie` a Request would drop.
      Object.defineProperty(request, 'headers', {
        value: withCookies(request.headers),
      });

      return Promise.resolve(app.fetch(request));
    },

    signIn: async (email: string, password: string): Promise<boolean> => {
      try {
        const { headers } = await auth.api.signInEmail({
          body: { email, password },
          returnHeaders: true,
        });

        remember(headers);

        return true;
      } catch {
        return false;
      }
    },

    signOut: async (): Promise<void> => {
      await auth.api.signOut({ headers: withCookies() }).catch(() => null);
      jar.clear();
    },

    getSession: () => auth.api.getSession({ headers: withCookies() }),

    getActiveOrganization: () =>
      auth.api.getFullOrganization({ headers: withCookies() }),
  };
};

export type DemoServer = Awaited<ReturnType<typeof startDemoServer>>;
