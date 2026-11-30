import { Hono } from 'hono';
import { cors } from 'hono/cors';

import { auth } from '#/auth/auth';
import { env } from '#/lib/env';
import { logger } from '#/lib/logger';
import { withRequestCache } from '#/lib/requestCache';
import { attachmentRoutes } from '#/modules/attachment/routes';
import { printRoutes } from '#/modules/print/routes';
import { rpcHandler } from '#/router/handler';

/**
 * Every route the API answers, without a server around it: `index.ts` serves
 * it on a port, and the public demo (`demo/`) calls `app.fetch` in the browser.
 */
export const app = new Hono();

app.use(
  '*',
  cors({
    origin: env.WEB_ORIGIN,
    credentials: true,
  }),
);

// Every request gets its own catalogue cache, which is also where it ends:
// see lib/requestCache.ts.
app.use('*', (_c, next) => withRequestCache(() => next()));

// Better Auth owns its own routes; everything else goes through oRPC.
app.on(['GET', 'POST'], '/api/auth/*', (c) => auth.handler(c.req.raw));

app.use('/rpc/*', async (c, next) => {
  const { matched, response } = await rpcHandler.handle(c.req.raw, {
    prefix: '/rpc',
    context: { headers: c.req.raw.headers },
  });

  if (matched) {
    return c.newResponse(response.body, response);
  }

  return next();
});

app.route('/', attachmentRoutes);
app.route('/', printRoutes);

app.get('/health', (c) => c.json({ status: 'ok' }));

app.onError((error, c) => {
  logger.error({ err: error, path: c.req.path }, 'Unhandled request error');

  return c.json({ error: 'Internal server error' }, 500);
});
