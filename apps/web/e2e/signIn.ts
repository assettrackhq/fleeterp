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
  // The shared authenticator must remain in the same 30-second step as the
  // server until verification, not just when the code is sampled.
  const timestamp = Date.now();
  const stepRemaining = 30_000 - (timestamp % 30_000);
  if (stepRemaining < 5_000) await page.waitForTimeout(stepRemaining + 250);
  await page
    .getByLabel('Authentication code')
    .fill(currentOneTimeCode(browserFixtures.authenticatorSecret));
  await page.getByRole('button', { name: 'Verify and sign in' }).click();
  try {
    await page
      .getByRole('link', { name: 'Customers', exact: true })
      .waitFor({ state: 'visible' });
  } catch (error) {
    const snapshot = (await page.locator('body').ariaSnapshot()).slice(0, 8000);
    process.stdout.write(
      `Sign-in failed at ${page.url()}. Accessible page:\n${snapshot}\n`,
    );
    throw error;
  }
};
