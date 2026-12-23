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
import { type Money, money } from '../money';
import type { PrintedLine } from './salesPrintData';

/**
 * The page the legacy system prints for an invoice and a quotation, shared by
 * the credit note: header, Bill To, the lines with the document's tax shown
 * per unit, then the disclaimer, the bank and the totals side by side, and a
 * line for the customer to sign.
 */
export type SalesPage = {
  title: string;
  meta: [string, string][];
  stamp: string | null;
  customer: BillingParty;
  heading: string[];
  lines: PrintedLine[];
  totals: TotalRow[];
  taxName: string;
  taxRateBps: number;
  isTaxInclusive: boolean;
};

export type TotalRow = {
  label: string;
  value: Money | null;
  isStrong?: boolean;
};

const right = (text: string): TableCell => ({ text, alignment: 'right' });

const plus = (value: Money, tax: Money): Money =>
  money(value.amountMicros + tax.amountMicros, value.currencyCode);

const minus = (value: Money, tax: Money): Money =>
  money(value.amountMicros - tax.amountMicros, value.currencyCode);

/** The line's price before tax: unchanged when tax is added on top. */
const exclTax = (
  value: Money | null,
  tax: Money | null,
  isInclusive: boolean,
): Money | null =>
  value === null
    ? null
    : isInclusive && tax !== null
      ? minus(value, tax)
      : value;

/** The line's price with tax: unchanged when the price already includes it. */
const inclTax = (
  value: Money | null,
  tax: Money | null,
  isInclusive: boolean,
): Money | null =>
  value === null
    ? null
    : isInclusive || tax === null
      ? value
      : plus(value, tax);

const lineHeadings = (taxName: string): string[] => [
  'Item',
  'Description',
  'Qty',
  'UOM',
  `Unit price (excl ${taxName})`,
  taxName,
  `Unit price (incl ${taxName})`,
  `Net amount (incl ${taxName})`,
];

const lineTable = (page: SalesPage, locale: string): Content => ({
  table: {
    headerRows: 1,
    widths: [52, '*', 26, 28, 58, 46, 58, 64],
    body: [
      lineHeadings(page.taxName).map((text, index) => ({
        text,
        bold: true,
        alignment: index < 2 ? ('left' as const) : ('right' as const),
      })),
      ...page.lines.map((line) => [
        line.item,
        line.description,
        right(String(line.quantity)),
        right(line.uom),
        right(
          formatMoney(
            exclTax(line.unitPrice, line.unitTax, page.isTaxInclusive),
            locale,
          ),
        ),
        right(formatMoney(line.unitTax, locale)),
        right(
          formatMoney(
            inclTax(line.unitPrice, line.unitTax, page.isTaxInclusive),
            locale,
          ),
        ),
        right(
          formatMoney(
            inclTax(line.amount, line.amountTax, page.isTaxInclusive),
            locale,
          ),
        ),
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
    lineTable(page, locale),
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
              text: page.isTaxInclusive
                ? 'Prices include tax'
                : 'Prices exclude tax',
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
