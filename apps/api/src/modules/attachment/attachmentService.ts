import { randomUUID } from 'node:crypto';

import type { FileValue } from '@fleeterp/contracts';
import { and, eq } from 'drizzle-orm';

import { db } from '#/db/client';
import { attachment } from '#/db/schema/attachment';
import { env } from '#/lib/env';
import { fileStorage, storageKeyFor } from '#/modules/file-storage/fileStorage';

/**
 * Uploading and serving an attachment.
 *
 * The value a field stores is the `FileValue` returned here — `path` is the API
 * URL the browser fetches, not a filesystem path, so moving to another storage
 * driver does not rewrite every stored record.
 */
export class UploadError extends Error {}

const filePathFor = (id: string): string => `/files/${id}`;

export const toFileValue = (row: {
  id: string;
  name: string;
  mimeType: string;
  sizeBytes: number;
}): FileValue => ({
  id: row.id,
  name: row.name,
  path: filePathFor(row.id),
  mimeType: row.mimeType,
  sizeBytes: row.sizeBytes,
});

export const uploadAttachment = async (
  workspaceId: string,
  userId: string,
  file: { name: string; type: string; bytes: Buffer },
): Promise<FileValue> => {
  if (file.bytes.byteLength === 0) {
    throw new UploadError('The file is empty');
  }

  if (file.bytes.byteLength > env.STORAGE_MAX_BYTES) {
    throw new UploadError(
      `The file is larger than the ${Math.round(env.STORAGE_MAX_BYTES / 1024 / 1024)} MB limit`,
    );
  }

  const id = randomUUID();
  const key = storageKeyFor(workspaceId, id);

  // Written before the row exists: a row pointing at bytes that are not there
  // is a broken attachment, while bytes with no row are an orphan nothing
  // serves.
  await fileStorage.write(key, file.bytes);

  const [row] = await db
    .insert(attachment)
    .values({
      id,
      workspaceId,
      // A name arrives from a browser and is only ever shown, never used as a
      // path — the key is the id.
      name: file.name,
      mimeType: file.type === '' ? 'application/octet-stream' : file.type,
      sizeBytes: file.bytes.byteLength,
      storageKey: key,
      uploadedBy: userId,
    })
    .returning();

  if (row === undefined) throw new UploadError('The upload could not be saved');

  return toFileValue(row);
};

/**
 * The bytes, if this workspace owns them. The workspace comes from the
 * session — an id from another tenant is a 404 rather than a file.
 */
export const readAttachment = async (
  workspaceId: string,
  attachmentId: string,
): Promise<{ bytes: Buffer; name: string; mimeType: string } | null> => {
  const [row] = await db
    .select()
    .from(attachment)
    .where(
      and(
        eq(attachment.workspaceId, workspaceId),
        eq(attachment.id, attachmentId),
      ),
    )
    .limit(1);

  if (row === undefined) return null;

  return {
    bytes: await fileStorage.read(row.storageKey),
    name: row.name,
    mimeType: row.mimeType,
  };
};
