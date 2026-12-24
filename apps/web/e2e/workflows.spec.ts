import { browserFixtures } from './browserFixtures';
import { expect, guestTest, test } from './fixtures';
import { signIn } from './signIn';

test.beforeEach(async ({ page }) => {
  await page.goto('/dashboard');
});

guestTest('signs in an integrator administrator', async ({ page }) => {
  await signIn(page);
  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(
    page.getByRole('link', { name: 'Customers', exact: true }),
  ).toBeVisible();
});

test('completes a job, posts its invoice and records payment', async ({
  page,
}) => {
  await page.goto(`/job-forms/${browserFixtures.id}`);

  const statusField = page
    .getByRole('main')
    .getByText('Status', { exact: true })
    .first()
    .locator('..');
  await statusField.getByRole('button', { name: 'Programmed' }).click();
  const statusSelect = statusField.getByRole('combobox');
  await statusSelect.click();
  await expect(page.getByRole('listbox')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('listbox')).toHaveCount(0);
  await expect(statusSelect).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await page.getByRole('option', { name: 'Completed', exact: true }).focus();
  await page.keyboard.press('Enter');
  await expect(statusField).toContainText('Completed');

  await page.getByRole('button', { name: 'Raise invoice' }).click();
  const invoiceNotice = page.getByText(/Invoiced as TP-INV\d{6}/).last();
  await expect(invoiceNotice).toBeVisible();
  const invoiceNumber = (await invoiceNotice.textContent())?.match(
    /TP-INV\d{6}/,
  )?.[0];

  expect(invoiceNumber).toBeDefined();
  if (invoiceNumber === undefined) return;

  await page.goto('/invoices');
  await page.getByPlaceholder('Search invoices…').fill(invoiceNumber);
  const invoiceRow = page.getByRole('row').filter({ hasText: invoiceNumber });
  await expect(invoiceRow).toBeVisible();
  await invoiceRow.click();

  const invoiceStatus = page
    .getByRole('main')
    .getByText('Status', { exact: true })
    .first()
    .locator('..');
  await page.getByRole('button', { name: 'Post invoice' }).click();
  await page
    .getByRole('dialog')
    .getByRole('button', { name: 'Post invoice' })
    .click();
  await expect(page.getByText(`${invoiceNumber} posted`)).toBeVisible();
  await expect(invoiceStatus).toContainText('Posted');

  await page.getByRole('button', { name: 'Mark paid' }).click();
  await expect(page.getByText(`${invoiceNumber} marked paid`)).toBeVisible();
  await expect(invoiceStatus).toContainText('Paid');
  await expect(page.getByRole('button', { name: 'Mark paid' })).toHaveCount(0);

  await page.goto(`/assets/${browserFixtures.assetId}`);
  const serviceDate = page
    .getByText('Last service', { exact: true })
    .first()
    .locator('..');
  await expect(serviceDate).not.toContainText('—');
});

test('filters the large customer list and keeps it in the URL', async ({
  page,
}) => {
  await page.goto('/customers');
  await expect(page.getByRole('heading', { name: 'Customers' })).toBeVisible();
  await expect(
    page.getByRole('heading', { name: 'Customers' }).locator('..'),
  ).toContainText('+');

  await page.getByRole('button', { name: 'Filter', exact: true }).click();
  await page.getByRole('option', { name: 'Business name' }).click();
  await page
    .getByRole('dialog')
    .getByRole('textbox')
    .fill(browserFixtures.customerName);

  const result = page
    .getByRole('row')
    .filter({ hasText: browserFixtures.customerName });
  await expect(result).toBeVisible();
  await expect(page.locator('tbody tr')).toHaveCount(1);
  await expect(page).toHaveURL(/filters=/);

  await page.reload();
  await expect(result).toBeVisible();
  await expect(page.locator('tbody tr')).toHaveCount(1);
});
