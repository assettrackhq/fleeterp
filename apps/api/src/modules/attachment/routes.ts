import { Buffer } from 'node:buffer';

import { Hono } from 'hono';
import { bodyLimit } from 'hono/body-limit';

import { resolveAuthContext } from '#/auth/session';
import { env } from '#/lib/env';
import { logger } from '#/lib/logger';
import {
  canReadAttachment,
  readAttachment,
  UploadError,
  uploadAttachment,
} from './attachmentService';

/**
 * Upload and download, as HTTP routes rather than oRPC procedures.
 *
 * A file is a stream and a content type, which is what multipart and a plain
 * `GET` are for — putting a base64 blob through an RPC envelope to keep the
 * router uniform would cost a third more bytes and lose browser caching. The
 * session, the workspace and the permission are resolved by the same function
 * the procedures use, so the two paths cannot disagree about who is calling.
 */
export const attachmentRoutes = new Hono();

const INLINE_TYPES = new Set([
  'image/png',
  'image/jpeg',
  'image/gif',
  'image/webp',
  'application/pdf',
]);

// Multipart framing adds a little over the file itself; anything far beyond
// the storage limit is refused before it is buffered into memory.
const MULTIPART_OVERHEAD_BYTES = 64 * 1024;

attachmentRoutes.post(
  '/files',
  bodyLimit({
    maxSize: env.STORAGE_MAX_BYTES + MULTIPART_OVERHEAD_BYTES,
    onError: (c) => c.json({ error: 'The file is too large' }, 413),
  }),
  async (c) => {
    const auth = await resolveAuthContext(c.req.raw.headers);

    if (auth === null) return c.json({ error: 'Unauthorized' }, 401);

    // A stored file is inert until a record points at it, and that write is
    // gated per object. What is checked here is only that the caller may write
    // some record — a read-only member has nothing to attach a file to.
    const canWrite = [...auth.permissions].some(
      (permission) =>
        permission === 'workspace.update' ||
        permission.endsWith(':create') ||
        permission.endsWith(':update'),
    );

    if (!canWrite) {
      return c.json({ error: 'Missing a create or update permission' }, 403);
    }

    const body = await c.req.parseBody();
    const file = body.file;

    if (!(file instanceof File)) {
      return c.json({ error: 'No file in the request' }, 400);
    }

    try {
      const value = await uploadAttachment(auth.workspaceId, auth.userId, {
        name: file.name,
        type: file.type,
        bytes: Buffer.from(await file.arrayBuffer()),
      });

      return c.json(value, 201);
    } catch (error) {
      if (error instanceof UploadError) {
        return c.json({ error: error.message }, 400);
      }

      logger.error({ err: error }, 'upload failed');

      return c.json({ error: 'The upload could not be stored' }, 500);
    }
  },
);

attachmentRoutes.get('/files/:id', async (c) => {
  const auth = await resolveAuthContext(c.req.raw.headers);

  if (auth === null) return c.json({ error: 'Unauthorized' }, 401);

  // Files carry no owner id of their own. The JSONB file fields locate the
  // record, whose object supplies the same read permission as records.get.
  // An unlinked upload has no record permission to inherit, so it stays private.
  if (!(await canReadAttachment(auth, c.req.param('id')))) {
    return c.json({ error: 'Not found' }, 404);
  }

  const found = await readAttachment(auth.workspaceId, c.req.param('id')).catch(
    () => null,
  );

  // Another tenant's id is indistinguishable from one that does not exist,
  // which is the point.
  if (found === null) return c.json({ error: 'Not found' }, 404);

  // The stored type is whatever the uploading browser claimed. Rendering it
  // inline on the API origin would let an uploaded HTML or SVG file run script
  // with the viewer's session, so only types a browser cannot execute are
  // shown inline; everything else downloads as opaque bytes.
  const inline = INLINE_TYPES.has(found.mimeType);

  return c.body(found.bytes.buffer as ArrayBuffer, 200, {
    'Content-Type': inline ? found.mimeType : 'application/octet-stream',
    'Content-Disposition': `${inline ? 'inline' : 'attachment'}; filename*=UTF-8''${encodeURIComponent(found.name)}`,
    'X-Content-Type-Options': 'nosniff',
    'Content-Security-Policy': "sandbox; default-src 'none'",
    // Private: the bytes are workspace-scoped, so a shared cache must not keep
    // them.
    'Cache-Control': 'private, max-age=3600',
  });
});
