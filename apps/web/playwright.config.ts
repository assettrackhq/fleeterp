import { defineConfig } from '@playwright/test';
import { browserTest } from './e2e/settings';

export default defineConfig({
  testDir: './e2e',
  globalSetup: './e2e/globalSetup.ts',
  fullyParallel: false,
  workers: 1,
  timeout: 90_000,
  expect: { timeout: 15_000 },
  use: {
    baseURL: browserTest.webOrigin,
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure',
    viewport: { width: 1440, height: 900 },
  },
  webServer: [
    {
      command: 'pnpm --filter @fleeterp/api dev',
      env: {
        NODE_ENV: 'test',
        PORT: new URL(browserTest.apiOrigin).port,
        DATABASE_URL: browserTest.databaseUrl,
        BETTER_AUTH_SECRET: 'browser-test-auth-secret-at-least-32-characters',
        BETTER_AUTH_URL: browserTest.apiOrigin,
        WEB_ORIGIN: browserTest.webOrigin,
        REDIS_URL: process.env.E2E_REDIS_URL ?? 'redis://127.0.0.1:6379',
        // Every browser test signs in through the real two-factor UI. Better
        // Auth allows three such calls per IP in ten seconds by default.
        AUTH_RATE_LIMIT: 'off',
        CREDENTIALS_ENCRYPTION_KEY:
          'browser-test-encryption-key-at-least-32-characters',
        STORAGE_DRIVER: 'local',
        STORAGE_LOCAL_PATH: './test-results/storage',
      },
      // The suite owns this database, so it must also own the app using it.
      reuseExistingServer: false,
      timeout: 30_000,
      url: `${browserTest.apiOrigin}/health`,
    },
    {
      command: 'pnpm build && pnpm preview:e2e',
      env: {
        VITE_API_URL: browserTest.apiOrigin,
        WEB_ORIGIN: browserTest.webOrigin,
      },
      // The suite owns this database, so it must also own the app using it.
      reuseExistingServer: false,
      timeout: 120_000,
      url: browserTest.webOrigin,
    },
  ],
});
