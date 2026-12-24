import { and, asc, eq, isNull } from 'drizzle-orm';

import { db } from '#/db/client';
import { product } from '#/db/schema/product';
import type { ObjectDefinition } from '#/metadata/metadataService';
import { requireRecord } from '#/metadata/recordGuards';
import { resolveRelations } from '#/metadata/relationLabels';
import type { AnyRow } from '#/metadata/row';
import {
  type BillingParty,
  loadBillingParty,
} from '#/modules/customer/billingParty';
import { type BillingTerms, snapshotOf } from '../billingSnapshot';
import { SALES_DOCUMENTS } from '../documents';
import { asMoney, type Money, money, taxOf } from '../money';

/** The sales documents a customer is handed on paper. */
export type PrintedSalesDocument = 'quotations' | 'invoices' | 'credit-notes';

export type PrintedLine = {
  item: string;
  description: string;
  quantity: number;
  uom: string;
  unitPrice: Money | null;
  // The tax on one unit; zero on an exempt product, as `totalsOf` taxes it.
  unitTax: Money | null;
  amount: Money | null;
  amountTax: Money | null;
};

export type SalesPrintData = {
  object: ObjectDefinition;
  // Relations resolved to `{ id, label }`, as `fieldText` reads them.
  row: AnyRow;
  customer: BillingParty;
  lines: PrintedLine[];
};

const taxOn = (
  value: Money | null,
  taxable: boolean,
  terms: BillingTerms,
): Money | null =>
  value === null
    ? null
    : taxable
      ? taxOf(value, terms)
      : money(0, value.currencyCode);

const loadLines = async (
  workspaceId: string,
  documentName: PrintedSalesDocument,
  documentId: string,
  terms: BillingTerms,
): Promise<PrintedLine[]> => {
  const { lines } = SALES_DOCUMENTS[documentName];
  const rows = await db
    .select({
      item: product.alias,
      name: product.name,
      taxable: product.taxable,
      description: lines.description,
      quantity: lines.quantity,
      uom: lines.uom,
      unitPrice: lines.unitPrice,
      amount: lines.amount,
    })
    .from(lines)
    .innerJoin(product, eq(lines.productId, product.id))
    .where(
      and(
        eq(lines.workspaceId, workspaceId),
        eq(lines.documentId, documentId),
        isNull(lines.deletedAt),
      ),
    )
    .orderBy(asc(lines.position), asc(lines.recordNumber));

  return rows.map((row) => {
    const taxable = row.taxable === true;
    const unitPrice = asMoney(row.unitPrice);
    const amount = asMoney(row.amount);

    return {
      item: row.item,
      description: row.description ?? row.name,
      quantity: row.quantity,
      uom: row.uom,
      unitPrice,
      unitTax: taxOn(unitPrice, taxable, terms),
      amount,
      amountTax: taxOn(amount, taxable, terms),
    };
  });
};

/**
 * Everything a printed sales document shows, read once. The header is read
 * through the metadata layer, so a field added to the catalogue is there
 * without a change here; the customer and the lines are read directly,
 * because the print needs columns — the address, the product's alias — that
 * a relation label does not carry.
 */
export const loadSalesPrint = async (
  workspaceId: string,
  documentName: PrintedSalesDocument,
  recordId: string,
): Promise<SalesPrintData> => {
  const { object, row } = await requireRecord(
    db,
    workspaceId,
    documentName,
    recordId,
  );
  const terms = snapshotOf(row as BillingTerms);
  const [[resolved], printedCustomer, lines] = await Promise.all([
    resolveRelations(workspaceId, object, [row]),
    loadBillingParty(workspaceId, String(row.customerId)),
    loadLines(workspaceId, documentName, recordId, terms),
  ]);

  return { object, row: resolved ?? row, customer: printedCustomer, lines };
};
