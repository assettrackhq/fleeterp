import { ORPCError } from '@orpc/server';
import { Hono } from 'hono';

import { resolveAuthContext } from '#/auth/session';
import { logger } from '#/lib/logger';
import { printRecord } from './printService';

/**
 * `GET /print/{objectName}/{recordId}` — the document as a PDF, inline, so
 * the browser opens it in a tab to read, print or save. The legacy system
 * answers `/v1/action/{module}/print/{id}` the same way.
 *
 * A route rather than a procedure for the reason attachments are one: a PDF
 * is bytes and a content type, and a plain `GET` is what a browser tab can
 * open.
 */
export const printRoutes = new Hono();

printRoutes.get('/print/:objectName/:recordId', async (c) => {
  const auth = await resolveAuthContext(c.req.raw.headers);

  if (auth === null) return c.json({ error: 'Unauthorized' }, 401);

  try {
    const document = await printRecord(
      auth,
      c.req.param('objectName'),
      c.req.param('recordId'),
    );

    return c.body(new Uint8Array(document.bytes), 200, {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `inline; filename="${document.filename}"`,
      // A document changes when its record does; the next print must show it.
      'Cache-Control': 'private, no-store',
    });
  } catch (error) {
    if (error instanceof ORPCError) {
      return c.json({ error: error.message }, error.status as 403 | 404);
    }

    logger.error({ err: error }, 'print failed');

    return c.json({ error: 'The document could not be printed' }, 500);
  }
});
