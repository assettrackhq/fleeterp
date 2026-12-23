import type { Onboarding } from '@fleeterp/contracts';
import { and, eq, isNotNull, isNull } from 'drizzle-orm';

import { db } from '#/db/client';
import { customer } from '#/db/schema/customer';
import { product } from '#/db/schema/product';
import {
  workspaceEmailAccount,
  workspaceProfile,
} from '#/db/schema/workspaceProfile';

const hasText = (value: string | null): boolean =>
  value !== null && value.trim().length > 0;

/**
 * Setup progress is a read model of actual workspace data. Billing readiness
 * is supplied by the billing module because currency and tax have one model,
 * shared with invoice posting, rather than a checklist-specific interpretation.
 */
export const getOnboarding = async (
  workspaceId: string,
  billingReadiness: Promise<boolean>,
): Promise<Onboarding> => {
  const [
    profileRows,
    emailRows,
    pricedProductCount,
    customerCount,
    isBillingReady,
  ] = await Promise.all([
    db
      .select({
        address: workspaceProfile.address,
        contactNo: workspaceProfile.contactNo,
        csEmail: workspaceProfile.csEmail,
        logoUrl: workspaceProfile.logoUrl,
        bankAccountName: workspaceProfile.bankAccountName,
        bankAccountNumber: workspaceProfile.bankAccountNumber,
        bankName: workspaceProfile.bankName,
      })
      .from(workspaceProfile)
      .where(
        and(
          eq(workspaceProfile.workspaceId, workspaceId),
          isNull(workspaceProfile.deletedAt),
        ),
      )
      .limit(1),
    db
      .select({ id: workspaceEmailAccount.id })
      .from(workspaceEmailAccount)
      .where(
        and(
          eq(workspaceEmailAccount.workspaceId, workspaceId),
          eq(workspaceEmailAccount.type, 'invoice'),
          isNull(workspaceEmailAccount.deletedAt),
        ),
      )
      .limit(1),
    db.$count(
      product,
      and(
        eq(product.workspaceId, workspaceId),
        isNull(product.deletedAt),
        isNotNull(product.price),
      ),
    ),
    db.$count(
      customer,
      and(eq(customer.workspaceId, workspaceId), isNull(customer.deletedAt)),
    ),
    billingReadiness,
  ]);

  const profile = profileRows[0];

  return {
    steps: [
      {
        key: 'company',
        isDone:
          profile !== undefined &&
          hasText(profile.address) &&
          hasText(profile.contactNo) &&
          hasText(profile.csEmail),
      },
      { key: 'billing', isDone: isBillingReady },
      {
        key: 'branding',
        isDone:
          profile !== undefined &&
          hasText(profile.logoUrl) &&
          hasText(profile.bankAccountName) &&
          hasText(profile.bankAccountNumber) &&
          hasText(profile.bankName),
      },
      { key: 'email', isDone: emailRows.length > 0 },
      { key: 'products', isDone: pricedProductCount > 0 },
      { key: 'customer', isDone: customerCount > 0 },
    ],
  };
};
