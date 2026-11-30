import { monthOf, periodBilledOn } from '#/modules/sales/billingPeriod';
import { DAY_MS } from '#/modules/sales/numbering';
import { advance } from '#/modules/sales/schedule';
import { pad, pick } from './seedHelpers';

/**
 * One demo row per sales document, without its lines or totals — those are
 * priced afterwards by the same functions the application prices with.
 *
 * The shapes come from the live screens: a quotation is approved and then
 * invoiced, an invoice is unposted until it is posted and then paid, a
 * subscription bills monthly and carries the next run date. The numbers are
 * invented; the lifecycles are not.
 */
export type SeedCustomer = {
  id: string;
  priceLevelId: string | null;
  paymentTerm: number;
};

type RowArgs = {
  workspaceId: string;
  index: number;
  customer: SeedCustomer;
  random: () => number;
  now: number;
};

const daysAgo = (now: number, random: () => number, span: number): Date =>
  new Date(now - Math.floor(random() * span) * DAY_MS);

const daysAfter = (date: Date, days: number, now: number): Date =>
  new Date(Math.min(date.getTime() + days * DAY_MS, now));

const QUOTE_DESCRIPTIONS = [
  'NEW INSTALLATION FOR 1 x NEW VEHICLE POM',
  'NEW INSTALLATIONS FOR 2 VEHICLES POM BRANCH',
  'REMOVAL/TRANSFER BETWEEN TWO VEHICLES',
  'SERVICE CHECK — UNIT NOT REPORTING',
  'REPLACEMENT TRACKER AFTER ACCIDENT',
  'FLEET ROLLOUT — STAGE 1',
];

export const quotationRow = ({
  workspaceId,
  index,
  customer,
  random,
  now,
}: RowArgs) => ({
  workspaceId,
  recordNumber: `TP-QT${pad(index + 1, 5)}`,
  status: pick(
    ['open', 'open', 'approved', 'invoiced', 'invoiced', 'canceled'] as const,
    random,
  ),
  quoteDate: daysAgo(now, random, 180),
  customerId: customer.id,
  salesPerson: pick(['Grace Kila', 'Rachel Wari', 'Mark Tovue'], random),
  description: pick(QUOTE_DESCRIPTIONS, random),
});

export const invoiceRow = ({
  workspaceId,
  index,
  customer,
  random,
  now,
}: RowArgs) => {
  const invoiceDate = daysAgo(now, random, 240);
  const status = pick(
    [
      'unposted',
      'pending',
      'posted',
      'posted',
      'paid',
      'paid',
      'canceled',
    ] as const,
    random,
  );
  const isPosted = status === 'posted' || status === 'paid';

  return {
    workspaceId,
    recordNumber: `TP-INV${pad(index + 1, 6)}`,
    status,
    invoiceDate,
    // The customer's own term, as `raiseInvoice` stamps it.
    dueDate: new Date(invoiceDate.getTime() + customer.paymentTerm * DAY_MS),
    customerId: customer.id,
    name: 'MONTHLY SUBSCRIPTION',
    poNumber:
      random() > 0.6 ? `PO-${pad(Math.floor(random() * 9999), 4)}` : null,
    description: pick(
      [
        'MONTHLY SUBSCRIPTION',
        'NEW INSTALLATION',
        'SERVICE CHECK',
        'REPLACEMENT UNIT',
      ],
      random,
    ),
    // A monthly charge, billed for the month it is dated in.
    billingPeriodFrom: monthOf(invoiceDate),
    billingPeriodTo: monthOf(invoiceDate),
    // A recent invoice is posted and paid today at the latest, never tomorrow.
    postedAt: isPosted ? daysAfter(invoiceDate, 1, now) : null,
    paidAt: status === 'paid' ? daysAfter(invoiceDate, 20, now) : null,
  };
};

export const contractRow = ({
  workspaceId,
  index,
  customer,
  random,
  now,
}: RowArgs) => {
  const startDate = daysAgo(now, random, 900);

  return {
    workspaceId,
    recordNumber: `TP-CT${pad(index + 1, 5)}`,
    status: pick(
      ['active', 'active', 'active', 'expired', 'new'] as const,
      random,
    ),
    name: `CONTRACT ${pad(index + 1, 3)}`,
    customerId: customer.id,
    startDate,
    // The live system writes 45-year terms, which is its way of saying "until
    // someone cancels it".
    endDate: new Date(startDate.getTime() + 45 * 365 * DAY_MS),
    description: pick(
      ['MONTHLY K72', 'YEARLY 1100 + GST', 'MONTHLY PER UNIT K66'],
      random,
    ),
  };
};

export const subscriptionRow = ({
  workspaceId,
  index,
  customer,
  random,
  now,
}: RowArgs) => {
  // Spread over 45 days against a 30-day cycle, so about a third of the demo
  // subscriptions are overdue and the billing run has work to do.
  const lastRun = daysAgo(now, random, 45);
  const interval = pick(
    ['monthly', 'monthly', 'monthly', 'annually'] as const,
    random,
  );
  const nextRunAt = advance(lastRun, interval);

  return {
    workspaceId,
    recordNumber: `TP-SUB${pad(index + 1, 6)}`,
    status: pick(['active', 'active', 'active', 'nonactive'] as const, random),
    party: pick(
      ['customer', 'customer', 'customer', 'reseller', 'sub_company'] as const,
      random,
    ),
    name: pick(
      [
        'MONTHLY SUBSCRIPTION',
        'MONTHLY SUBSCRIPTION LAE',
        'MONTHLY SUBSCRIPTION POM',
        'ANNUAL SUBSCRIPTION',
      ],
      random,
    ),
    customerId: customer.id,
    interval,
    lastRunAt: lastRun,
    nextRunAt,
    billingDay: lastRun.getUTCDate(),
    ...periodBilledOn(nextRunAt, interval),
    description: 'RECURRING TRACKING CHARGE',
  };
};
