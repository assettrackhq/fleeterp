import { format, parseISO } from 'date-fns';
import type { CurrencyValue } from './valueGuards';

/**
 * Money is stored in micros (1/1,000,000 of a unit) so nothing is ever a float.
 * The legacy system stores `price: 16.5` and multiplies it by a quantity.
 */
export const formatCurrency = (value: CurrencyValue, locale = ''): string =>
  new Intl.NumberFormat(locale === '' ? undefined : locale, {
    style: 'currency',
    currency: value.currencyCode,
  }).format(value.amountMicros / 1_000_000);

export const formatNumber = (value: number, locale = ''): string =>
  new Intl.NumberFormat(locale === '' ? undefined : locale).format(value);

// Dates cross the wire as ISO 8601 strings and are formatted here, once per
// type, rather than by whatever renders them.
export const formatDate = (value: string): string =>
  format(parseISO(value), 'd MMM yyyy');

export const formatDateTime = (value: string): string =>
  format(parseISO(value), 'd MMM yyyy HH:mm');

// A MONTH is `YYYY-MM`, which parseISO reads as the first of that month.
export const formatMonth = (value: string): string =>
  format(parseISO(value), 'MMM yyyy');

export const formatFileSize = (bytes: number): string => {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};
