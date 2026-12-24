import { ORPCError } from '@orpc/server';

import { db } from '#/db/client';
import type { ObjectDefinition } from '#/metadata/metadataService';
import { getField } from '#/metadata/metadataService';
import type { RecordRules } from '#/metadata/recordRules';
import type { AnyRow } from '#/metadata/row';
import { checkBillingPeriod, periodBilledOn } from './billingPeriod';
import { loadBillingSnapshot } from './billingSnapshot';
import { contractInForce } from './contractsInForce';
import { creditNoteRules } from './creditNotes';
import {
  DOCUMENT_OF_LINE,
  SALES_DOCUMENTS,
  type SalesDocumentName,
} from './documents';
import { stampDueDate } from './dueDate';
import { documentLineRules, requireOpen } from './lineRules';
import { paymentRules } from './payments';
import { defaultPriceLevelId } from './pricing';

/**
 * The record rules of the sales module, registered by object name.
 *
 * The line rules — pricing and totals — are in `lineRules.ts`; what is here is
 * what applies to a document, a price or a customer's level as a whole.
 */

/**
 * A new customer is on the default level unless it names another, so the card
 * says what the customer pays rather than leaving it to be inferred.
 */
const customerRules: RecordRules = {
  beforeCreate: async ({ values, context }) =>
    values.priceLevelId == null
      ? { priceLevelId: await defaultPriceLevelId(db, context.workspaceId) }
      : {},
};

/**
 * The default level's price is the product's own `price`. A level-price row
 * for it would be a second answer to the same question, and pricing would
 * never read it.
 */
const refuseDefaultLevel = async (
  workspaceId: string,
  priceLevelId: unknown,
): Promise<AnyRow> => {
  if (
    typeof priceLevelId === 'string' &&
    priceLevelId === (await defaultPriceLevelId(db, workspaceId))
  ) {
    throw new ORPCError('BAD_REQUEST', {
      message: "The default level's price is the product's own Price",
      data: { field: 'priceLevelId' },
    });
  }

  return {};
};

const productPriceRules: RecordRules = {
  beforeCreate: ({ values, context }) =>
    refuseDefaultLevel(context.workspaceId, values.priceLevelId),
  beforeUpdate: ({ values, context }) =>
    refuseDefaultLevel(context.workspaceId, values.priceLevelId),
};

/**
 * A new priced document is stamped with the workspace's current currency and
 * tax. Existing documents keep theirs: the columns are not writable fields, so
 * no edit can reach them, and moving the company to another country never
 * rewrites what was already invoiced.
 */
const billingStamp = async (
  documentName: SalesDocumentName,
  tx: Parameters<typeof loadBillingSnapshot>[0],
  workspaceId: string,
): Promise<AnyRow> =>
  SALES_DOCUMENTS[documentName].hasTotals
    ? loadBillingSnapshot(tx, workspaceId)
    : {};

/**
 * What every sales document checks about itself. A closed one refuses edits to
 * itself as well as to its lines, and a billing period typed on it has to read
 * as a period.
 *
 * An invoice's status is moved by `sales.postInvoice` and `sales.payInvoice`,
 * never by an edit — the services write the column directly, which is what
 * makes "posted" mean the work was done rather than that someone typed it. A
 * quotation's `invoiced` is written the same way, by `sales.convertQuotation`.
 */
const documentRules = (documentName: SalesDocumentName): RecordRules => ({
  beforeCreate: async ({ tx, values, context }) => ({
    ...checkBillingPeriod(values),
    ...(await billingStamp(documentName, tx, context.workspaceId)),
  }),
  beforeUpdate: ({ current, values }) => {
    requireOpen(documentName, current.status);

    return checkBillingPeriod(values, current);
  },
  beforeDelete: ({ current }) => requireOpen(documentName, current.status),
});

/**
 * The day a subscription bills on is the day its next run was set to by a
 * person. The run writes `nextRunAt` directly and does not come through here,
 * so only a deliberate move changes the day.
 */
const billingDayOf = (nextRunAt: unknown): AnyRow =>
  nextRunAt instanceof Date ? { billingDay: nextRunAt.getUTCDate() } : {};

/**
 * A plan names the contract it was sold under, as the legacy form shows it
 * beside the lines: the customer's contract in force, unless the form chose.
 */
const contractOf = async (
  workspaceId: string,
  values: AnyRow,
): Promise<AnyRow> =>
  values.contractId == null && typeof values.customerId === 'string'
    ? {
        contractId: await contractInForce(db, workspaceId, values.customerId),
      }
    : {};

/**
 * The months the next run bills follow "Next run" and the interval, so moving
 * either one moves them. The run writes the next period itself.
 */
const periodOf = (
  object: ObjectDefinition,
  values: AnyRow,
  current: AnyRow,
): AnyRow => {
  if (values.nextRunAt === undefined && values.interval === undefined) {
    return {};
  }

  const nextRunAt = values.nextRunAt ?? current.nextRunAt;
  const interval =
    values.interval ??
    current.interval ??
    getField(object, 'interval').defaultValue;

  return nextRunAt instanceof Date
    ? periodBilledOn(nextRunAt, String(interval))
    : {};
};

const subscriptionRules: RecordRules = {
  beforeCreate: async ({ tx, object, values, context }) => ({
    ...billingDayOf(values.nextRunAt),
    ...periodOf(object, values, {}),
    ...(await contractOf(context.workspaceId, values)),
    ...(await billingStamp('subscriptions', tx, context.workspaceId)),
  }),
  beforeUpdate: ({ object, values, current }) => ({
    ...billingDayOf(values.nextRunAt),
    ...periodOf(object, values, current),
  }),
};

/**
 * An invoice is a sales document that also falls due, and when is a fact
 * about its date and its customer — so a write to either restamps it.
 */
const invoiceRules: RecordRules = {
  beforeCreate: async ({ tx, values, context }) => ({
    ...checkBillingPeriod(values),
    ...(await stampDueDate(context.workspaceId, values)),
    ...(await billingStamp('invoices', tx, context.workspaceId)),
  }),
  beforeUpdate: async ({ values, current, context }) => {
    requireOpen('invoices', current.status);

    return {
      ...checkBillingPeriod(values, current),
      ...(await stampDueDate(context.workspaceId, values, current)),
    };
  },
  beforeDelete: ({ current }) => requireOpen('invoices', current.status),
};

export const salesRules: Record<string, RecordRules> = {
  customers: customerRules,
  'product-prices': productPriceRules,
  subscriptions: subscriptionRules,
  quotations: documentRules('quotations'),
  invoices: invoiceRules,
  contracts: documentRules('contracts'),
  'credit-notes': creditNoteRules,
  payments: paymentRules,
  ...Object.fromEntries(
    Object.entries(DOCUMENT_OF_LINE).map(([lineObjectName, documentName]) => [
      lineObjectName,
      documentLineRules(documentName),
    ]),
  ),
};
