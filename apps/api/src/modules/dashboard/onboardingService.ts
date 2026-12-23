import type { Onboarding } from '@fleeterp/contracts';
import { and, eq, isNotNull, isNull } from 'drizzle-orm';

import { db } from '#/db/client';
import { customer } from '#/db/schema/customer';
import { product } from '#/db/schema/product';
import {
  workspaceEmailAccount,
  workspaceProfile,
} from '#/db/schema/workspaceProfile';
import { isBillingConfigured } from '../sales/billingSnapshot';

const hasText = (value: string | null): boolean =>
  value !== null && value.trim().length > 0;

/**
 * The checklist reads the same workspace billing fields used to stamp and
 * post documents, through the billing module's one readiness predicate.
 */
export const getOnboarding = async (
  workspaceId: string,
): Promise<Onboarding> => {
  const [profileRows, emailRows, pricedProductCount, customerCount] =
    await Promise.all([
      db
        .select({
          address: workspaceProfile.address,
          contactNo: workspaceProfile.contactNo,
          csEmail: workspaceProfile.csEmail,
          currencyCode: workspaceProfile.currencyCode,
          taxName: workspaceProfile.taxName,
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
      { key: 'billing', isDone: isBillingConfigured(profile ?? {}) },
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
