import type { Page } from '@playwright/test';
import { browserFixtures } from './browserFixtures';
import { currentOneTimeCode } from './oneTimeCode';
import { browserTest } from './settings';

/** Use the same sign-in and mandatory authenticator UI as an integrator. */
export const signIn = async (page: Page): Promise<void> => {
  await page.goto('/login');
  await page.getByLabel('Email').fill(browserTest.adminEmail);
  await page
    .getByLabel('Password', { exact: true })
    .fill(browserTest.adminPassword);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  // Do not spend an authenticator step navigating through both login stages.
  const now = Date.now();
  await page.waitForTimeout(oneTimeCodeSafeDelay(now));
  await page
    .getByLabel('Authentication code')
    .fill(currentOneTimeCode(browserFixtures.authenticatorSecret, Date.now()));
  await page.getByRole('button', { name: 'Verify and sign in' }).click();
  await page
    .getByRole('link', { name: 'Customers', exact: true })
    .waitFor({ state: 'visible' });
};

const oneTimeCodeSafeDelay = (now: number): number => {
  const elapsedInStep = now % 30_000;
  return elapsedInStep > 25_000 ? 30_000 - elapsedInStep + 250 : 0;
};
