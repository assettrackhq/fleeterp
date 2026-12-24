import type { Onboarding } from '@fleeterp/contracts';
import { ORPCError } from '@orpc/server';
import { and, eq, isNotNull, isNull } from 'drizzle-orm';
import { db } from '#/db/client';
import { customer } from '#/db/schema/customer';
import { product } from '#/db/schema/product';
import {
  workspaceEmailAccount,
  workspaceProfile,
} from '#/db/schema/workspaceProfile';
import type { Queryable } from '#/metadata/recordNumbering';
import {
  isBillingConfigured,
  loadBillingSnapshot,
} from '../sales/billingSnapshot';

const hasText = (value: string | null): boolean =>
  value !== null && value.trim().length > 0;

const isBillingReady = async (
  tx: Queryable,
  workspaceId: string,
): Promise<boolean> => {
  try {
    return isBillingConfigured(await loadBillingSnapshot(tx, workspaceId));
  } catch (error) {
    if (error instanceof ORPCError && error.code === 'PRECONDITION_FAILED') {
      return false;
    }
    throw error;
  }
};

/**
 * The checklist reads the same workspace billing fields used to stamp and
 * post documents, through the billing module's one readiness predicate.
 */
export const getOnboarding = async (workspaceId: string): Promise<Onboarding> =>
  db.transaction(async (tx) => {
    const [profileRows, emailRows, pricedProductCount, customerCount, billing] =
      await Promise.all([
        tx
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
        tx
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
        tx.$count(
          product,
          and(
            eq(product.workspaceId, workspaceId),
            isNull(product.deletedAt),
            isNotNull(product.price),
          ),
        ),
        tx.$count(
          customer,
          and(
            eq(customer.workspaceId, workspaceId),
            isNull(customer.deletedAt),
          ),
        ),
        isBillingReady(tx, workspaceId),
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
        { key: 'billing', isDone: billing },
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
  });
