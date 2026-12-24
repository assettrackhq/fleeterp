import type { FieldMetadata } from '@fleeterp/contracts';
import { ORPCError } from '@orpc/server';

/**
 * The raw side of a filter: turning whatever crossed the wire into the type the
 * column actually holds, and refusing it clearly when it cannot be.
 */
export const asText = (value: unknown): string => {
  if (typeof value !== 'string') {
    throw new ORPCError('BAD_REQUEST', { message: 'Expected a text value' });
  }

  return value;
};

export const asList = (value: unknown): string[] => {
  if (!Array.isArray(value) || value.some((item) => typeof item !== 'string')) {
    throw new ORPCError('BAD_REQUEST', {
      message: 'Expected a list of values',
    });
  }

  return value;
};

export const asPair = (value: unknown): [unknown, unknown] => {
  if (!Array.isArray(value) || value.length !== 2) {
    throw new ORPCError('BAD_REQUEST', {
      message: '"between" expects exactly two bounds',
    });
  }

  return [value[0], value[1]];
};

const asDate = (value: unknown): Date => {
  const date = value instanceof Date ? value : new Date(String(value));

  if (Number.isNaN(date.getTime())) {
    throw new ORPCError('BAD_REQUEST', { message: 'Expected a date' });
  }

  return date;
};

const asNumber = (value: unknown): number => {
  // A CURRENCY value arrives as { amountMicros, currencyCode }; what a
  // comparison means for it is the amount.
  const raw =
    typeof value === 'object' && value !== null && 'amountMicros' in value
      ? (value as { amountMicros: unknown }).amountMicros
      : value;
  const parsed = Number(raw);

  if (Number.isNaN(parsed)) {
    throw new ORPCError('BAD_REQUEST', { message: 'Expected a number' });
  }

  return parsed;
};

const END_OF_DAY = 86_399_999;

/** A relative date filter is a whole-day window, not a timestamp offset. */
export const asDayCount = (value: unknown): number => {
  const count = asNumber(value);

  if (!Number.isInteger(count) || count < 0) {
    throw new ORPCError('BAD_REQUEST', {
      message: 'Expected a non-negative whole number of days',
    });
  }

  return count;
};

/**
 * The value a comparison is made against, in the type the column actually
 * holds.
 *
 * This is the layer the filters were missing: a date crosses the wire as the
 * ISO string `2026-01-01`, and handing that string to a `timestamptz` column
 * makes the driver call `.toISOString()` on a string — a 500, on every date
 * filter.
 *
 * Dates also need a second reading. A DATE field means a *day*, while the
 * column stores a moment: "on 1 June" is the whole of that day, and "up to
 * 30 June" includes the 30th. So each bound is resolved twice, once at the
 * start of its day and once at the end, and each operator picks the edge that
 * makes it inclusive of what the user said.
 */
export type Bounds = { lower: unknown; upper: unknown };

export const boundsFor = (field: FieldMetadata, value: unknown): Bounds => {
  switch (field.type) {
    case 'DATE': {
      const date = asDate(value);
      const start = new Date(date);

      start.setUTCHours(0, 0, 0, 0);

      return {
        lower: start,
        upper: new Date(start.getTime() + END_OF_DAY),
      };
    }
    case 'DATE_TIME': {
      const date = asDate(value);

      return { lower: date, upper: date };
    }
    case 'NUMBER':
    case 'CURRENCY': {
      const parsed = asNumber(value);

      return { lower: parsed, upper: parsed };
    }
    default:
      return { lower: value, upper: value };
  }
};
