import { and, eq, isNull } from 'drizzle-orm';

import { product } from '#/db/schema/product';
import type { Tx } from '#/metadata/recordNumbering';
import { SALES_DOCUMENTS, type SalesDocumentName } from './documents';
import { asMoney, GST_RATE, type Money, money, multiply, sum } from './money';

export type DocumentTotals = {
  subtotal: Money;
  taxTotal: Money;
  total: Money;
};

/**
 * Subtotal, GST and total from a set of lines.
 *
 * The tax is summed over the taxable lines only — a service or a levy can be
 * exempt, and a document that applied 10% to everything would be wrong by
 * exactly the exempt lines. It is computed here and stored rather than derived
 * on read for the same reason: what a customer was charged has to survive a
 * later change to a product's `taxable` flag.
 */
export const totalsOf = (
  lines: { amount: Money | null; taxable: boolean }[],
): DocumentTotals => {
  const amounts = lines.map((line) => line.amount).filter((a) => a !== null);
  const subtotal = sum(amounts);
  const taxable = lines
    .filter((line) => line.taxable)
    .map((line) => line.amount)
    .filter((a) => a !== null);
  const taxTotal = multiply(sum(taxable, subtotal.currencyCode), GST_RATE);

  return {
    subtotal,
    taxTotal,
    total: money(
      subtotal.amountMicros + taxTotal.amountMicros,
      subtotal.currencyCode,
    ),
  };
};

/**
 * Recomputes a document's totals from the lines as they now stand, and writes
 * them.
 *
 * Called after every line write. A total that can drift from its own lines is
 * not a total, and the catalogue marks the three money fields read-only
 * precisely so this is the only thing that sets them.
 */
export const retotal = async (
  tx: Tx,
  workspaceId: string,
  documentName: SalesDocumentName,
  documentId: string,
): Promise<DocumentTotals | null> => {
  const document = SALES_DOCUMENTS[documentName];

  if (!document.hasTotals) return null;

  const rows = await tx
    .select({ amount: document.lines.amount, taxable: product.taxable })
    .from(document.lines)
    .innerJoin(product, eq(document.lines.productId, product.id))
    .where(
      and(
        eq(document.lines.workspaceId, workspaceId),
        eq(document.lines.documentId, documentId),
        isNull(document.lines.deletedAt),
      ),
    );

  const totals = totalsOf(
    rows.map((row) => ({
      amount: asMoney(row.amount),
      taxable: row.taxable === true,
    })),
  );

  await tx
    .update(document.table)
    .set(totals as never)
    .where(
      and(
        eq(document.table.workspaceId, workspaceId),
        eq(document.table.id, documentId),
      ),
    );

  return totals;
};
