import { formatMoney, type TextFormat } from '#/lib/format';
import { fieldText } from '#/metadata/fieldText';
import { getField } from '#/metadata/metadataService';
import { type Letterhead, loadLetterhead } from '#/modules/print/letterhead';
import { renderPdf } from '#/modules/print/pdf';
import type { PrintLayout } from '#/modules/print/printLayout';
import { type BilledRow, snapshotOf } from '../billingSnapshot';
import { asMoney, taxRatePercent } from '../money';
import {
  loadSalesPrint,
  type PrintedSalesDocument,
  type SalesPrintData,
} from './salesPrintData';
import { type SalesPage, salesPage, type TotalRow } from './salesPrintLayout';

type Show = (fieldName: string) => string;

/** What one sales document prints that the others do not. */
type SalesPrintKind = {
  title: string;
  noun: string;
  filePrefix: string;
  // The document's status, stamped under its number once it has one worth
  // stamping; a draft prints bare.
  stamps: Partial<Record<string, string>>;
  meta: (show: Show, letterhead: Letterhead) => [string, string][];
  // Beside Bill To: what the document is for.
  heading: (show: Show) => string[];
  totalLabel: string;
  // Rows after the total — what has been paid against it, and what is left.
  settlement?: (data: SalesPrintData) => TotalRow[];
};

// The legacy invoice writes its period into the description as text; here it
// is a pair of MONTH fields, printed as one line.
const periodLine = (show: Show): string => {
  const from = show('billingPeriodFrom');
  const to = show('billingPeriodTo');

  if (from === '') return '';

  return to === '' || to === from
    ? `Billing period ${from}`
    : `Billing period ${from} to ${to}`;
};

const KINDS: Record<PrintedSalesDocument, SalesPrintKind> = {
  quotations: {
    title: 'QUOTATION',
    noun: 'Quotation',
    filePrefix: 'quotation',
    stamps: { canceled: 'CANCELED' },
    meta: (show, { settings }) => [
      ['No.', show('recordNumber')],
      ['Date', show('quoteDate')],
      ['Sales person', show('salesPerson')],
      ['Validity', `${settings.quotationValidityDays} days`],
    ],
    heading: (show) => [show('description'), periodLine(show)],
    totalLabel: 'Quotation total',
  },
  invoices: {
    title: 'TAX INVOICE',
    noun: 'Invoice',
    filePrefix: 'invoice',
    stamps: { posted: 'POSTED', paid: 'PAID', canceled: 'CANCELED' },
    meta: (show) => [
      ['No.', show('recordNumber')],
      ['Date', show('invoiceDate')],
      ['Due date', show('dueDate')],
      ['PO number', show('poNumber')],
    ],
    heading: (show) => [show('name'), show('description'), periodLine(show)],
    totalLabel: 'Invoice total',
    settlement: ({ row }) =>
      row.postedAt === null
        ? []
        : [
            { label: 'Amount paid', value: asMoney(row.amountPaid) },
            { label: 'Amount credited', value: asMoney(row.amountCredited) },
            {
              label: 'Balance due',
              value: asMoney(row.balanceDue),
              isStrong: true,
            },
          ],
  },
  'credit-notes': {
    title: 'CREDIT NOTE',
    noun: 'Credit note',
    filePrefix: 'credit-note',
    stamps: { posted: 'POSTED' },
    meta: (show) => [
      ['No.', show('recordNumber')],
      ['Date', show('creditDate')],
      ['Invoice', show('invoiceId')],
    ],
    heading: (show) => [show('reason')],
    totalLabel: 'Credit total',
  },
};

const showFor =
  (data: SalesPrintData, format: TextFormat): Show =>
  (fieldName) =>
    fieldText(getField(data.object, fieldName), data.row[fieldName], format);

/** What the printed page says, before it is laid out — the part worth testing. */
export const salesPageOf = (
  documentName: PrintedSalesDocument,
  data: SalesPrintData,
  letterhead: Letterhead,
): SalesPage => {
  const kind = KINDS[documentName];
  const show = showFor(data, letterhead.profile);
  const terms = snapshotOf(data.row as BilledRow);

  return {
    title: kind.title,
    meta: kind.meta(show, letterhead),
    stamp: kind.stamps[String(data.row.status)] ?? null,
    customer: data.customer,
    heading: kind.heading(show).filter((text) => text !== ''),
    lines: data.lines,
    taxName: terms.taxName,
    taxRateBps: terms.taxRateBps,
    isTaxInclusive: terms.isTaxInclusive,
    totals: [
      { label: 'Subtotal', value: asMoney(data.row.subtotal) },
      {
        label: `${terms.taxName} ${taxRatePercent(terms.taxRateBps)}%`,
        value: asMoney(data.row.taxTotal),
      },
      {
        label: kind.totalLabel,
        value: asMoney(data.row.total),
        isStrong: true,
      },
      ...(kind.settlement?.(data) ?? []),
    ],
  };
};

const salesPrintLayout = (documentName: PrintedSalesDocument): PrintLayout => {
  const kind = KINDS[documentName];

  return {
    render: async (workspaceId, recordId) => {
      const [data, letterhead] = await Promise.all([
        loadSalesPrint(workspaceId, documentName, recordId),
        loadLetterhead(workspaceId),
      ]);
      const page = salesPageOf(documentName, data, letterhead);

      return {
        filename: `${kind.filePrefix}-${String(data.row.recordNumber)}.pdf`,
        bytes: await renderPdf({
          info: { title: `${kind.noun} ${String(data.row.recordNumber)}` },
          content: salesPage(letterhead, page),
        }),
      };
    },

    envelope: async (workspaceId, recordId) => {
      const [data, { profile }] = await Promise.all([
        loadSalesPrint(workspaceId, documentName, recordId),
        loadLetterhead(workspaceId, false),
      ]);
      const recordNumber = String(data.row.recordNumber);
      const total = formatMoney(asMoney(data.row.total), profile.locale);

      return {
        recordNumber,
        recipient: data.customer.email,
        subject: `${kind.noun} ${recordNumber} from ${profile.name}`,
        body: [
          `Dear ${data.customer.attention ?? data.customer.name},`,
          '',
          `Please find attached ${kind.noun.toLowerCase()} ${recordNumber}` +
            (total === '' ? '.' : ` for ${total}.`),
          '',
          'Kind regards,',
          profile.name,
        ].join('\n'),
      };
    },
  };
};

export const SALES_PRINT_LAYOUTS: Record<PrintedSalesDocument, PrintLayout> = {
  quotations: salesPrintLayout('quotations'),
  invoices: salesPrintLayout('invoices'),
  'credit-notes': salesPrintLayout('credit-notes'),
};
