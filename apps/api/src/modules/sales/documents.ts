import { and, count, eq, isNull } from 'drizzle-orm';

import { contract, contractLine } from '#/db/schema/contract';
import { creditNote, creditNoteLine } from '#/db/schema/creditNote';
import { invoice, invoiceLine } from '#/db/schema/invoice';
import { quotation, quotationLine } from '#/db/schema/quotation';
import { subscription, subscriptionLine } from '#/db/schema/subscription';
import type { Tx } from '#/metadata/recordNumbering';

/**
 * The sales documents and the line table each one owns.
 *
 * Everything in this module works on "a document and its lines" rather than on
 * invoices specifically — the totals are computed the same way four times, and
 * a rule written once against this map cannot be forgotten on the fourth.
 *
 * Keyed by `namePlural`, the same key `RecordRules` and the web app's
 * `OBJECT_ACTIONS` use.
 */
export const SALES_DOCUMENTS = {
  quotations: {
    table: quotation,
    lines: quotationLine,
    lineObjectName: 'quotation-lines',
    label: 'quotation',
    // A contract prices what may be charged; it does not order any of it, so
    // its lines carry no quantity, no amount, and the contract no total.
    hasTotals: true,
    // Once invoiced, the invoice carries the quote's numbers; a quote that
    // could still change would no longer be what was invoiced.
    frozenStatuses: ['invoiced', 'canceled'],
  },
  invoices: {
    table: invoice,
    lines: invoiceLine,
    lineObjectName: 'invoice-lines',
    label: 'invoice',
    hasTotals: true,
    // Once posted, an invoice is a statement about the past.
    frozenStatuses: ['posted', 'paid', 'canceled'],
  },
  subscriptions: {
    table: subscription,
    lines: subscriptionLine,
    lineObjectName: 'subscription-lines',
    label: 'subscription',
    hasTotals: true,
    frozenStatuses: [],
  },
  'credit-notes': {
    table: creditNote,
    lines: creditNoteLine,
    lineObjectName: 'credit-note-lines',
    label: 'credit note',
    hasTotals: true,
    // Once posted, its total is off the invoice's balance.
    frozenStatuses: ['posted'],
  },
  contracts: {
    table: contract,
    lines: contractLine,
    lineObjectName: 'contract-lines',
    label: 'contract',
    hasTotals: false,
    frozenStatuses: [],
  },
} as const;

export type SalesDocumentName = keyof typeof SALES_DOCUMENTS;

/** The line object names, keyed the other way round — a rule is registered per line object. */
export const DOCUMENT_OF_LINE: Record<string, SalesDocumentName> =
  Object.fromEntries(
    Object.entries(SALES_DOCUMENTS).map(([name, document]) => [
      document.lineObjectName,
      name as SalesDocumentName,
    ]),
  );

/** How many live lines a document has — posting one with none is refused. */
export const countLines = async (
  tx: Tx,
  workspaceId: string,
  documentName: SalesDocumentName,
  documentId: string,
): Promise<number> => {
  const { lines } = SALES_DOCUMENTS[documentName];
  const [row] = await tx
    .select({ value: count() })
    .from(lines)
    .where(
      and(
        eq(lines.workspaceId, workspaceId),
        eq(lines.documentId, documentId),
        isNull(lines.deletedAt),
      ),
    );

  return row?.value ?? 0;
};
