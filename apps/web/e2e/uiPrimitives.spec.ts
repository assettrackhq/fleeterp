import { expect, test } from './fixtures';

test('supports keyboard and outside-click dismissal in shared overlays', async ({
  page,
}) => {
  await page.goto('/customers');
  await expect(
    page.getByRole('heading', { name: 'Customers', exact: true }),
  ).toBeVisible();

  const create = page.getByRole('button', {
    name: 'New customer',
    exact: true,
  });
  await create.click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  process.stdout.write(
    `DIALOG RESTORE FOCUS: ${await page.evaluate(() => document.activeElement?.outerHTML)}\n`,
  );
  await expect(create).toBeFocused();

  await create.click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.getByRole('heading', { name: 'Customers', exact: true }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);

  const filter = page.getByRole('button', { name: 'Filter', exact: true });
  await filter.click();
  await expect(page.getByPlaceholder('Filter by…')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByPlaceholder('Filter by…')).toHaveCount(0);
  await expect(filter).toBeFocused();

  await filter.click();
  await page.getByRole('heading', { name: 'Customers', exact: true }).click();
  await expect(page.getByPlaceholder('Filter by…')).toHaveCount(0);

  const columns = page.getByRole('button', { name: 'Columns', exact: true });
  await columns.click();
  await expect(page.getByRole('menu')).toBeVisible();
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Escape');
  await expect(page.getByRole('menu')).toHaveCount(0);
  await expect(columns).toBeFocused();
});

test('toggles checkboxes with the keyboard', async ({ page }) => {
  await page.goto('/customers');
  const selectAll = page.getByRole('checkbox', {
    name: 'Select all loaded rows',
  });
  await expect(selectAll).toBeVisible();

  await selectAll.focus();
  await page.keyboard.press('Space');
  await expect(selectAll).toHaveAttribute('aria-checked', 'true');
  await page.keyboard.press('Space');
  await expect(selectAll).toHaveAttribute('aria-checked', 'false');
});

test('shows tooltips on keyboard focus and dismisses them with Escape', async ({
  page,
}) => {
  await page.goto('/dashboard');
  await page
    .getByRole('button', { name: 'Collapse sidebar', exact: true })
    .click();

  const customers = page.getByRole('link', {
    name: 'Customers',
    exact: true,
  });
  await customers.focus();
  await expect(page.getByRole('tooltip')).toHaveText('Customers');
  await page.keyboard.press('Escape');
  await expect(page.getByRole('tooltip')).toHaveCount(0);
});
