import type { Content, TableCell } from 'pdfmake/interfaces';

import { formatMoney } from '#/lib/format';
import type { BillingParty } from '#/modules/customer/billingParty';
import {
  bankBlock,
  documentHeader,
  type Letterhead,
  numberedBlock,
  partyBlock,
  signatureLine,
} from '#/modules/print/letterhead';
import { type Money, sum } from '../money';
import type { PrintedLine } from './salesPrintData';

/**
 * The page the legacy system prints for an invoice and a quotation, shared by
 * the credit note: header, Bill To, the lines with GST shown per unit, then the
 * disclaimer, the bank and the totals side by side, and a line for the
 * customer to sign.
 */
export type SalesPage = {
  title: string;
  meta: [string, string][];
  stamp: string | null;
  customer: BillingParty;
  heading: string[];
  lines: PrintedLine[];
  totals: TotalRow[];
};

export type TotalRow = {
  label: string;
  value: Money | null;
  isStrong?: boolean;
};

const right = (text: string): TableCell => ({ text, alignment: 'right' });

const withTax = (value: Money | null, tax: Money | null): Money | null =>
  value === null ? null : sum(tax === null ? [value] : [value, tax]);

const LINE_HEADINGS = [
  'Item',
  'Description',
  'Qty',
  'UOM',
  'Unit price (excl GST)',
  'GST',
  'Unit price (incl GST)',
  'Net amount (incl GST)',
];

const lineTable = (lines: PrintedLine[], locale: string): Content => ({
  table: {
    headerRows: 1,
    widths: [52, '*', 26, 28, 58, 46, 58, 64],
    body: [
      LINE_HEADINGS.map((text, index) => ({
        text,
        bold: true,
        alignment: index < 2 ? ('left' as const) : ('right' as const),
      })),
      ...lines.map((line) => [
        line.item,
        line.description,
        right(String(line.quantity)),
        right(line.uom),
        right(formatMoney(line.unitPrice, locale)),
        right(formatMoney(line.unitTax, locale)),
        right(formatMoney(withTax(line.unitPrice, line.unitTax), locale)),
        right(formatMoney(withTax(line.amount, line.amountTax), locale)),
      ]),
    ],
  },
  layout: 'lightHorizontalLines',
  fontSize: 8,
  margin: [0, 0, 0, 12],
});

const totalsTable = (totals: TotalRow[], locale: string): Content => ({
  table: {
    widths: ['*', 80],
    body: totals.map(({ label, value, isStrong = false }) => [
      { text: label, bold: isStrong },
      { text: formatMoney(value, locale), alignment: 'right', bold: isStrong },
    ]),
  },
  layout: 'lightHorizontalLines',
});

export const salesPage = (
  letterhead: Letterhead,
  page: SalesPage,
): Content[] => {
  const { locale } = letterhead.profile;

  return [
    documentHeader(letterhead, page),
    {
      columns: [
        { width: '*', stack: [partyBlock('Bill To', page.customer)] },
        {
          width: '*',
          stack: page.heading.map((text, index) => ({
            text,
            bold: index === 0,
          })),
        },
      ],
      columnGap: 16,
      margin: [0, 0, 0, 12],
    },
    lineTable(page.lines, locale),
    {
      columns: [
        {
          width: '*',
          stack: [
            ...numberedBlock('Disclaimer', letterhead.settings.documentTerms),
            ...bankBlock(letterhead),
          ],
        },
        {
          width: 210,
          stack: [
            totalsTable(page.totals, locale),
            {
              text: 'All prices are GST included',
              italics: true,
              color: '#666666',
              margin: [0, 4, 0, 0],
            },
          ],
        },
      ],
      columnGap: 16,
    },
    signatureLine('Customer signature & stamp'),
  ];
};
