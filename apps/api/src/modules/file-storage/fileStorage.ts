import { env } from '#/lib/env';
import { localDriver } from './drivers/localDriver';
import { s3Driver } from './drivers/s3Driver';
import type { StorageDriver } from './drivers/storageDriver';

/**
 * Where a file's bytes live. The driver is chosen once, from the environment,
 * and nothing outside this module knows which one it is — the same split as
 * Twenty's file-storage module.
 */
export const fileStorage: StorageDriver =
  env.STORAGE_DRIVER === 's3'
    ? s3Driver({
        bucket: env.S3_BUCKET,
        region: env.S3_REGION,
        accessKeyId: env.S3_ACCESS_KEY_ID,
        secretAccessKey: env.S3_SECRET_ACCESS_KEY,
        endpoint: env.S3_ENDPOINT,
      })
    : localDriver(env.STORAGE_LOCAL_PATH);

/** Workspace first, so tenants stay apart in a shared directory or bucket. */
export const storageKeyFor = (workspaceId: string, fileId: string): string =>
  `${workspaceId}/${fileId}`;
