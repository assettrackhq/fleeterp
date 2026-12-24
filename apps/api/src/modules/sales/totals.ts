import { ORPCError } from '@orpc/server';
import { and, eq, isNull } from 'drizzle-orm';

import { product } from '#/db/schema/product';
import type { Tx } from '#/metadata/recordNumbering';
import { SALES_DOCUMENTS, type SalesDocumentName } from './documents';
import {
  asMoney,
  type BillingTerms,
  type Money,
  money,
  sum,
  taxOf,
} from './money';

export type DocumentTotals = {
  subtotal: Money;
  taxTotal: Money;
  total: Money;
};

type TotalsTerms = Pick<
  BillingTerms,
  'currencyCode' | 'taxRateBps' | 'isTaxInclusive'
>;

/**
 * Subtotal, tax and total from a set of lines, in the document's own terms.
 *
 * The tax is summed over the taxable lines only — a service or a levy can be
 * exempt, and a document that applied the rate to everything would be wrong by
 * exactly the exempt lines. It is computed here and stored rather than derived
 * on read for the same reason: what a customer was charged has to survive a
 * later change to a product's `taxable` flag or to the company's tax rate.
 *
 * `subtotal` is always before tax and `total` is always what is payable. When
 * the company's prices include tax, the lines already hold the gross and the
 * tax is the part inside it, so the stored subtotal is reduced by that tax.
 */
export const totalsOf = (
  lines: { amount: Money | null; taxable: boolean }[],
  terms: TotalsTerms,
): DocumentTotals => {
  const amounts = lines
    .map((line) => line.amount)
    .filter((amount): amount is Money => amount !== null);
  const foreign = amounts.find(
    (amount) => amount.currencyCode !== terms.currencyCode,
  );

  if (foreign !== undefined) {
    throw new ORPCError('BAD_REQUEST', {
      message: `A ${terms.currencyCode} document cannot total a line priced in ${foreign.currencyCode}.`,
      data: { field: 'unitPrice' },
    });
  }

  const gross = sum(amounts, terms.currencyCode);
  const taxable = sum(
    lines
      .filter((line) => line.taxable)
      .map((line) => line.amount)
      .filter((amount): amount is Money => amount !== null),
    terms.currencyCode,
  );
  const taxTotal = taxOf(taxable, terms);

  return {
    subtotal: money(
      terms.isTaxInclusive
        ? gross.amountMicros - taxTotal.amountMicros
        : gross.amountMicros,
      terms.currencyCode,
    ),
    taxTotal,
    total: money(
      terms.isTaxInclusive
        ? gross.amountMicros
        : gross.amountMicros + taxTotal.amountMicros,
      terms.currencyCode,
    ),
  };
};

/**
 * Recomputes a document's totals from the lines as they now stand, and writes
 * them, under the currency and tax the document was stamped with.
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

  const [stamp] = await tx
    .select({
      currencyCode: document.table.currencyCode,
      taxRateBps: document.table.taxRateBps,
      isTaxInclusive: document.table.isTaxInclusive,
    })
    .from(document.table)
    .where(
      and(
        eq(document.table.workspaceId, workspaceId),
        eq(document.table.id, documentId),
      ),
    )
    .limit(1);

  if (stamp === undefined) return null;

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
    stamp,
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
