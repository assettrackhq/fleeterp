import './loadEnv';

import { z } from 'zod';

const envSchema = z.object({
  NODE_ENV: z
    .enum(['development', 'test', 'production'])
    .default('development'),
  PORT: z.coerce.number().default(3000),
  DATABASE_URL: z.url(),
  BETTER_AUTH_SECRET: z.string().min(32),
  BETTER_AUTH_URL: z.url(),
  WEB_ORIGIN: z.url(),
  REDIS_URL: z.url(),
  BULLMQ_PREFIX: z.string().min(1).default('bull'),
  AUTH_REDIS_PREFIX: z.string().min(1).default('fleeterp:auth:'),
  CREDENTIALS_ENCRYPTION_KEY: z.string().min(32),
  // A job form photo from a phone camera, with room to spare. Enforced on the
  // way in, because a stream that is only checked afterwards has already been
  // written to disk.
  STORAGE_MAX_BYTES: z.coerce
    .number()
    .int()
    .default(25 * 1024 * 1024),
});

// An empty `S3_ENDPOINT=` in a copied .env means "not set", not "invalid URL".
const blankAsUnset = <TSchema extends z.ZodType>(schema: TSchema) =>
  z.preprocess((value) => (value === '' ? undefined : value), schema);

/**
 * Where uploaded files live (`modules/file-storage`). Each driver brings the
 * settings it needs, so `STORAGE_DRIVER=s3` without a bucket fails here, at
 * boot, instead of at the first upload.
 */
const storageSchema = z.discriminatedUnion('STORAGE_DRIVER', [
  z.object({
    STORAGE_DRIVER: z.literal('local').default('local'),
    STORAGE_LOCAL_PATH: z.string().default('./.storage'),
  }),
  z.object({
    STORAGE_DRIVER: z.literal('s3'),
    S3_BUCKET: z.string().min(1),
    S3_REGION: z.string().min(1),
    S3_ACCESS_KEY_ID: z.string().min(1),
    S3_SECRET_ACCESS_KEY: z.string().min(1),
    // MinIO, Cloudflare R2 and the like; unset means AWS itself.
    S3_ENDPOINT: blankAsUnset(z.url().optional()),
  }),
]);

// Fail at boot, not at the first request that needs a missing variable.
export const env = envSchema.and(storageSchema).parse(process.env);
