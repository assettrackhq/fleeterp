import { ORPCError } from '@orpc/server';
import { and, eq } from 'drizzle-orm';

import { db } from '#/db/client';
import { product } from '#/db/schema/product';
import type { RecordRules } from '#/metadata/recordRules';
import type { AnyRow } from '#/metadata/row';
import { SALES_DOCUMENTS, type SalesDocumentName } from './documents';
import { asMoney, type Money, multiply } from './money';
import { contractRates, levelPrices, lineLevel, priceFor } from './pricing';
import { retotal } from './totals';

/**
 * What happens when a line on a sales document is written.
 *
 * Two things the record cannot do alone: its price comes from the customer's
 * contract or price level, and its document's totals come from all of its
 * lines. And one policy: a line on a closed document — a posted invoice, an
 * invoiced quotation — cannot be written at all.
 */

/** Refuses a write to a document in one of its frozen statuses, or to its lines. */
export const requireOpen = (
  documentName: SalesDocumentName,
  status: unknown,
): void => {
  const { frozenStatuses, label } = SALES_DOCUMENTS[documentName];
  const frozen: readonly string[] = frozenStatuses;

  if (frozen.includes(String(status))) {
    throw new ORPCError('CONFLICT', {
      message: `This ${label} is ${String(status)} and can no longer be changed.`,
    });
  }
};

type Parent = {
  id: string;
  status: string;
  customerId: string;
  /** What the document is billed in; a contract orders nothing, so it is null. */
  currencyCode: string | null;
};

const loadParent = async (
  documentName: SalesDocumentName,
  workspaceId: string,
  documentId: string,
): Promise<Parent> => {
  const { table, hasTotals } = SALES_DOCUMENTS[documentName];

  const [row] = await db
    .select({
      id: table.id,
      status: table.status,
      customerId: table.customerId,
      ...(hasTotals ? { currencyCode: table.currencyCode } : {}),
    })
    .from(table)
    .where(and(eq(table.workspaceId, workspaceId), eq(table.id, documentId)))
    .limit(1);

  if (row === undefined) {
    throw new ORPCError('NOT_FOUND', {
      message: 'The document this line belongs to does not exist',
      data: { field: 'documentId' },
    });
  }

  return {
    ...row,
    currencyCode: hasTotals ? (row.currencyCode ?? null) : null,
  };
};

/**
 * A document carries one currency: its lines cannot mix kina and euros, and
 * no exchange rate has been agreed anywhere to convert between them. A product
 * or contract priced in another currency is refused rather than silently
 * relabelled as the document's.
 */
const requireDocumentCurrency = (
  parent: Parent,
  unitPrice: Money | null,
): void => {
  if (
    parent.currencyCode === null ||
    unitPrice === null ||
    unitPrice.currencyCode === parent.currencyCode
  ) {
    return;
  }

  throw new ORPCError('BAD_REQUEST', {
    message: `This document is in ${parent.currencyCode}; this line is priced in ${unitPrice.currencyCode}. Use a price in ${parent.currencyCode}.`,
    data: { field: 'unitPrice' },
  });
};

/**
 * What a line is worth, and what it should say.
 *
 * The price is only derived when the caller did not give one: a line the
 * operator has priced by hand stays priced by hand, which is what the legacy
 * grid's editable Unit Price column implies.
 */
const priceLine = async (
  documentName: SalesDocumentName,
  workspaceId: string,
  parent: Parent,
  values: AnyRow,
): Promise<AnyRow> => {
  const productId = String(values.productId);

  const [chosen] = await db
    .select({
      id: product.id,
      name: product.name,
      price: product.price,
      uom: product.uom,
    })
    .from(product)
    .where(and(eq(product.workspaceId, workspaceId), eq(product.id, productId)))
    .limit(1);

  if (chosen === undefined) {
    throw new ORPCError('BAD_REQUEST', {
      message: 'No such product',
      data: { field: 'productId' },
    });
  }

  const priceLevelId = await lineLevel(
    db,
    workspaceId,
    parent.customerId,
    values.priceLevelId,
  );
  const [contract, levels] = await Promise.all([
    contractRates(db, workspaceId, parent.customerId),
    levelPrices(db, workspaceId, [productId]),
  ]);
  const unitPrice =
    asMoney(values.unitPrice) ??
    priceFor(chosen, priceLevelId, { contract, levels });

  if (unitPrice === null) {
    throw new ORPCError('BAD_REQUEST', {
      message: `${chosen.name} has no price for this customer — enter a unit price`,
      data: { field: 'unitPrice' },
    });
  }

  requireDocumentCurrency(parent, unitPrice);

  return {
    priceLevelId,
    ...(values.unitPrice === undefined || values.unitPrice === null
      ? { unitPrice }
      : {}),
    // Copied off the product so the document keeps saying what it said, even
    // after a rename.
    ...(typeof values.description === 'string'
      ? {}
      : { description: chosen.name }),
    ...(typeof values.uom === 'string' ? {} : { uom: chosen.uom ?? 'pcs' }),
    ...amountOf(documentName, unitPrice, values.quantity),
  };
};

/** `amount` is `unitPrice × quantity`, and a contract line has neither. */
const amountOf = (
  documentName: SalesDocumentName,
  unitPrice: Money | null,
  quantity: unknown,
): AnyRow => {
  if (!SALES_DOCUMENTS[documentName].hasTotals || unitPrice === null) return {};

  return {
    amount: multiply(unitPrice, typeof quantity === 'number' ? quantity : 1),
  };
};

export const documentLineRules = (
  documentName: SalesDocumentName,
): RecordRules => ({
  beforeCreate: async ({ values, context }) => {
    const parent = await loadParent(
      documentName,
      context.workspaceId,
      String(values.documentId),
    );

    requireOpen(documentName, parent.status);

    return priceLine(documentName, context.workspaceId, parent, values);
  },

  beforeUpdate: async ({ current, values, context }) => {
    const parent = await loadParent(
      documentName,
      context.workspaceId,
      String(current.documentId),
    );

    requireOpen(documentName, parent.status);

    // A different product or level is a different price, unless the same
    // write names one by hand; and a price or unit emptied is the product's
    // again, exactly as on a new line.
    const reprices =
      values.unitPrice === undefined &&
      (values.productId !== undefined || values.priceLevelId !== undefined);

    if (reprices || values.unitPrice === null || values.uom === null) {
      return priceLine(documentName, context.workspaceId, parent, {
        ...current,
        ...values,
        ...(reprices ? { unitPrice: undefined } : {}),
      });
    }

    const unitPrice = asMoney(values.unitPrice ?? current.unitPrice);
    const quantity = values.quantity ?? current.quantity;

    requireDocumentCurrency(parent, unitPrice);

    return amountOf(documentName, unitPrice, quantity);
  },

  beforeDelete: async ({ current, context }) => {
    const parent = await loadParent(
      documentName,
      context.workspaceId,
      String(current.documentId),
    );

    requireOpen(documentName, parent.status);
  },

  afterWrite: async ({ tx, rows, context }) => {
    // Every row in one write belongs to one document in the ordinary case, but
    // a multi-row delete does not have to, so each parent is retotalled once.
    const documentIds = new Set(rows.map((row) => String(row.documentId)));

    for (const documentId of documentIds) {
      await retotal(tx, context.workspaceId, documentName, documentId);
    }
  },
});
