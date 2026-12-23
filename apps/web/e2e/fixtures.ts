import { test as base, expect } from '@playwright/test';
import { signIn } from './signIn';

export const guestTest = base;
export const test = base.extend({
  page: async ({ page }, use) => {
    page.on('console', (message) =>
      process.stdout.write(`BROWSER ${message.type()}: ${message.text()}\n`),
    );
    page.on('pageerror', (error) =>
      process.stdout.write(`BROWSER PAGE ERROR: ${error.message}\n`),
    );
    await signIn(page);
    await use(page);
  },
});

export { expect };
