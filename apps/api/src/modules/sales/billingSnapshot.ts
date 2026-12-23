import { ORPCError } from '@orpc/server';
import { eq } from 'drizzle-orm';

import { workspaceProfile } from '#/db/schema/workspaceProfile';
import type { Queryable } from '#/metadata/recordNumbering';
import type { BillingTerms } from './money';

export type { BillingTerms };

/**
 * The currency and tax a document is raised under.
 *
 * A document keeps the terms it was stamped with when it was created, so a
 * later move of country or change of tax rate never rewrites what a customer
 * was already charged. New documents read the workspace profile; derived
 * documents (a quote's invoice, a subscription's invoice, a credit note) copy
 * the document they came from.
 */
export type BillingSnapshot = BillingTerms;

/**
 * The columns every priced document stamps. A row of any of the four document
 * tables satisfies this shape, which is how a derived document copies its
 * source without restating the field list.
 */
export type BilledRow = {
  currencyCode: string;
  taxName: string;
  taxRateBps: number;
  isTaxInclusive: boolean;
};

/**
 * The message a caller sees when the company has not chosen its currency or
 * tax yet. Shared so onboarding can show the same instruction in its checklist.
 */
export const BILLING_NOT_CONFIGURED_MESSAGE =
  'Choose the company currency and tax under Settings → Company profile before raising documents.';

/**
 * Whether a workspace profile is ready to price documents. A zero rate is a
 * valid choice (a country with no tax), so only a missing currency or tax name
 * makes a profile unconfigured. Accepts a bare row as well as the wire shape.
 */
export const isBillingConfigured = (profile: {
  currencyCode?: string | null;
  taxName?: string | null;
}): boolean =>
  typeof profile.currencyCode === 'string' &&
  profile.currencyCode.trim() !== '' &&
  typeof profile.taxName === 'string' &&
  profile.taxName.trim() !== '';

export const snapshotOf = (row: BilledRow): BillingSnapshot => ({
  currencyCode: row.currencyCode,
  taxName: row.taxName,
  taxRateBps: row.taxRateBps,
  isTaxInclusive: row.isTaxInclusive,
});

/**
 * The profile a new document is priced under. Nothing defaults to a country:
 * a workspace that has not chosen its currency and tax is told so before it
 * raises a document it cannot correctly total or print.
 */
export const loadBillingSnapshot = async (
  tx: Queryable,
  workspaceId: string,
): Promise<BillingSnapshot> => {
  const [row] = await tx
    .select({
      currencyCode: workspaceProfile.currencyCode,
      taxName: workspaceProfile.taxName,
      taxRateBps: workspaceProfile.taxRateBps,
      isTaxInclusive: workspaceProfile.isTaxInclusive,
    })
    .from(workspaceProfile)
    .where(eq(workspaceProfile.workspaceId, workspaceId))
    .limit(1);

  if (
    row === undefined ||
    row.currencyCode.trim() === '' ||
    row.taxName.trim() === ''
  ) {
    throw new ORPCError('PRECONDITION_FAILED', {
      message:
        'Choose the company currency and tax rate under Settings → Company profile before raising documents.',
    });
  }

  return snapshotOf({ ...row, currencyCode: row.currencyCode.toUpperCase() });
};
