import { test as base, expect } from '@playwright/test';
import { signIn } from './signIn';

export const guestTest = base;

export const test = base.extend({
  page: async ({ page }, use) => {
    await signIn(page);
    await use(page);
  },
});
export { expect };
