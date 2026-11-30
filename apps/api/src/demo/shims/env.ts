import { DEMO_API_ORIGIN } from '../credentials';

// Stands in for lib/env.ts in the demo build. There is no environment in a
// browser, and nothing here is secret: the database is the visitor's own copy.
export const env = {
  NODE_ENV: 'production',
  PORT: 0,
  DATABASE_URL: 'pglite://demo',
  BETTER_AUTH_SECRET: 'fleeterp-public-demo-fleeterp-public-demo',
  BETTER_AUTH_URL: DEMO_API_ORIGIN,
  WEB_ORIGIN: 'https://demo.fleeterp.app',
  REDIS_URL: 'redis://demo.invalid',
  CREDENTIALS_ENCRYPTION_KEY: 'fleeterp-public-demo-fleeterp-public-demo',
  STORAGE_MAX_BYTES: 5 * 1024 * 1024,
  STORAGE_DRIVER: 'local',
  STORAGE_LOCAL_PATH: '',
} as const;
