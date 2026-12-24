import type { FieldValue } from '@fleeterp/contracts';

/**
 * Values as a document shows them, in the workspace's locale — `K 1,234.50`
 * and `1 Oct 2026` for Papua New Guinea.
 *
 * A DATE is midnight UTC on its day, so it is formatted in UTC: in any zone
 * west of Greenwich it would otherwise print as the day before.
 */
// A workspace that has not chosen its locale yet still has to render text:
// a neutral tag keeps formatting from throwing, and is never stored as the
// company's own choice.
const localeOf = (locale: string): string =>
  locale.trim() === '' ? 'en-US' : locale;

export const formatMoney = (
  value: FieldValue<'CURRENCY'> | null,
  locale: string,
): string =>
  value === null
    ? ''
    : new Intl.NumberFormat(localeOf(locale), {
        style: 'currency',
        currency: value.currencyCode,
      }).format(value.amountMicros / 1_000_000);

type Instant = Date | string | null | undefined;

/** How a value is written out: in which locale, and on whose clock. */
export type TextFormat = { locale: string; timeZone: string };

const formatInstant = (
  value: Instant,
  locale: string,
  options: Intl.DateTimeFormatOptions,
): string =>
  value === null || value === undefined || value === ''
    ? ''
    : new Intl.DateTimeFormat(localeOf(locale), options).format(
        new Date(value),
      );

export const formatDay = (value: Instant, locale: string): string =>
  formatInstant(value, locale, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });

// A time of day is where it happened: the workspace's clock on a document, the
// reader's on an export. The locale says how to write it, not where it is.
export const formatDateTime = (
  value: Instant,
  { locale, timeZone }: TextFormat,
): string =>
  formatInstant(value, locale, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: isTimeZone(timeZone) ? timeZone : 'UTC',
  });

/** A MONTH value, `2026-10`, as `Oct 2026`. */
export const formatMonth = (month: string, locale: string): string =>
  formatInstant(`${month}-01T00:00:00Z`, locale, {
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });

/**
 * An instant as the wall clock reads it in `timeZone`, carried in a Date whose
 * UTC fields are that reading. A spreadsheet date has no zone — it is the
 * digits on the clock — so this is what makes a time in an exported file the
 * time the reader saw on screen.
 */
export const wallClock = (instant: Date, timeZone: string): Date => {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-US', {
      timeZone,
      hourCycle: 'h23',
      year: 'numeric',
      month: 'numeric',
      day: 'numeric',
      hour: 'numeric',
      minute: 'numeric',
      second: 'numeric',
    })
      .formatToParts(instant)
      .map((part) => [part.type, Number(part.value)]),
  );

  return new Date(
    Date.UTC(
      parts.year ?? 0,
      (parts.month ?? 1) - 1,
      parts.day ?? 1,
      parts.hour ?? 0,
      parts.minute ?? 0,
      parts.second ?? 0,
      instant.getUTCMilliseconds(),
    ),
  );
};

/** Whether the runtime knows a time zone by this name. */
export const isTimeZone = (timeZone: string): boolean => {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone });

    return true;
  } catch {
    return false;
  }
};
