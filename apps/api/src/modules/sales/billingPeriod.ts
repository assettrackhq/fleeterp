import { ORPCError } from '@orpc/server';

import type { AnyRow } from '#/metadata/row';
import { monthsIn } from './schedule';

/**
 * The months a document is for — the legacy "Add Billing Period" control, a
 * month and a year twice. Stored as MONTH fields (`YYYY-MM`), which compare in
 * calendar order as text.
 */
export type BillingPeriod = {
  billingPeriodFrom: string;
  billingPeriodTo: string;
};

/** The calendar month a moment falls in, on the UTC calendar a DATE is in. */
export const monthOf = (at: Date): string => at.toISOString().slice(0, 7);

const addMonths = (month: string, count: number): string =>
  monthOf(
    new Date(
      Date.UTC(
        Number(month.slice(0, 4)),
        Number(month.slice(5, 7)) - 1 + count,
      ),
    ),
  );

/**
 * **Decided, not observed.** A run bills in advance: the run
 * scheduled in October on a quarterly plan bills October to December. Counted
 * from the scheduled date, like the next run itself, so an early or a late run
 * bills the same months.
 */
export const periodBilledOn = (
  scheduledAt: Date,
  interval: string,
): BillingPeriod => {
  const from = monthOf(scheduledAt);

  return {
    billingPeriodFrom: from,
    billingPeriodTo: addMonths(from, monthsIn(interval) - 1),
  };
};

const periodField = (values: AnyRow, current: AnyRow, name: string) =>
  values[name] === undefined ? (current[name] ?? null) : values[name];

/**
 * A period typed on a document reads as the whole of it after the write: a
 * start on its own is that one month, an end needs a start, and it cannot
 * finish before it begins.
 */
export const checkBillingPeriod = (
  values: AnyRow,
  current: AnyRow = {},
): AnyRow => {
  if (
    values.billingPeriodFrom === undefined &&
    values.billingPeriodTo === undefined
  ) {
    return {};
  }

  const from = periodField(values, current, 'billingPeriodFrom');
  const to = periodField(values, current, 'billingPeriodTo');

  if (from === null && to !== null) {
    throw new ORPCError('BAD_REQUEST', {
      message: 'A billing period needs the month it starts in',
      data: { field: 'billingPeriodFrom' },
    });
  }

  if (from !== null && to === null) return { billingPeriodTo: from };

  if (String(from) > String(to)) {
    throw new ORPCError('BAD_REQUEST', {
      message: 'A billing period cannot end before it starts',
      data: { field: 'billingPeriodTo' },
    });
  }

  return {};
};
