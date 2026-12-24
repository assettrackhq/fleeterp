import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { db } from '#/db/client';
import {
  workspaceEmailAccount,
  workspaceProfile,
} from '#/db/schema/workspaceProfile';
import { getOnboarding } from '#/modules/dashboard/onboardingService';
import { makeCustomer, makeProduct } from '../helpers/fixtures';
import {
  createTestWorkspace,
  dropTestWorkspace,
  writeContextFor,
} from '../helpers/workspace';

describe('first-time setup checklist', () => {
  let workspaceId: string;

  beforeAll(async () => {
    workspaceId = await createTestWorkspace();
  });

  afterAll(async () => {
    await dropTestWorkspace(workspaceId);
  });

  it('starts with nothing marked done', async () => {
    await db
      .update(workspaceProfile)
      .set({ currencyCode: '', taxName: '' })
      .where(eq(workspaceProfile.workspaceId, workspaceId));

    const onboarding = await getOnboarding(workspaceId);

    expect(onboarding.steps.map((step) => step.key)).toEqual([
      'company',
      'billing',
      'branding',
      'email',
      'products',
      'customer',
    ]);
    expect(onboarding.steps.every((step) => !step.isDone)).toBe(true);
  });

  it('marks steps from profile, email, priced product and customer data', async () => {
    const context = writeContextFor(workspaceId);

    await db
      .update(workspaceProfile)
      .set({
        address: '1 Harbour Way',
        currencyCode: 'AUD',
        taxName: 'No tax',
        taxRateBps: 0,
        locale: 'en-AU',
        timeZone: 'Australia/Sydney',
        contactNo: '+675 7000 0000',
        csEmail: 'support@example.com',
        logoUrl: '/files/7ff7930d-e7b1-41e8-9475-a262f8055e32',
        bankAccountName: 'Example Tracking Ltd',
        bankAccountNumber: '123456789',
        bankName: 'Example Bank',
      })
      .where(eq(workspaceProfile.workspaceId, workspaceId));
    await db.insert(workspaceEmailAccount).values({
      workspaceId,
      type: 'invoice',
      email: 'invoices@example.com',
      host: 'smtp.example.com',
    });
    await makeProduct(context);
    await makeCustomer(context, { businessName: 'First Customer Ltd' });

    const onboarding = await getOnboarding(workspaceId);

    expect(onboarding.steps.every((step) => step.isDone)).toBe(true);
  });

  it('stays incomplete when either the currency or the tax name is blank', async () => {
    for (const currencyCode of ['', 'AUD']) {
      const taxName = currencyCode === '' ? 'No tax' : '';
      await db
        .update(workspaceProfile)
        .set({ currencyCode, taxName })
        .where(eq(workspaceProfile.workspaceId, workspaceId));

      const onboarding = await getOnboarding(workspaceId);
      const billing = onboarding.steps.find((step) => step.key === 'billing');

      expect(billing?.isDone).toBe(false);
    }
  });
});
