/**
 * Money arithmetic, in one place, in integers.
 *
 * CONTRIBUTING.md, rule 5: money is `{ amountMicros, currencyCode }` and no float ever
 * touches it. Every multiplication below therefore rounds once, at the end, and
 * every sum is integer addition — two lines that each round to the nearest cent
 * must add up to the same total the customer is asked for.
 */
export type Money = { amountMicros: number; currencyCode: string };

/**
 * What a document was priced under: its currency, the name of its tax, the
 * rate in basis points (1000 = 10%) and whether its prices include that tax.
 * The rate lives in integer basis points so 23% VAT is exactly 2300, not
 * 0.23000000000000001.
 */
export type BillingTerms = {
  currencyCode: string;
  taxName: string;
  taxRateBps: number;
  isTaxInclusive: boolean;
};

export const isMoney = (value: unknown): value is Money =>
  typeof value === 'object' &&
  value !== null &&
  typeof (value as Money).amountMicros === 'number' &&
  typeof (value as Money).currencyCode === 'string';

export const asMoney = (value: unknown): Money | null =>
  isMoney(value) ? value : null;

export const money = (amountMicros: number, currencyCode: string): Money => ({
  amountMicros: Math.round(amountMicros),
  currencyCode,
});

export const multiply = (value: Money, factor: number): Money =>
  money(value.amountMicros * factor, value.currencyCode);

/**
 * Adds money values in the currency the caller names. A document carries one
 * currency, so the caller always knows it from the document or the profile.
 */
export const sum = (values: Money[], currencyCode: string): Money =>
  money(
    values.reduce((total, value) => total + value.amountMicros, 0),
    currencyCode,
  );

/**
 * The tax in an amount of `base`, rounded once to the currency's micros.
 *
 * Exclusive: the base is before tax, so tax is `base × rate`. Inclusive: the
 * base already contains the tax, so the tax inside it is
 * `base × rate / (1 + rate)`. Either way the rate is basis points, and a zero
 * rate charged by a company in a country with no tax is exactly zero.
 */
export const taxOf = (
  base: Money,
  terms: Pick<BillingTerms, 'taxRateBps' | 'isTaxInclusive'>,
): Money => {
  if (terms.taxRateBps === 0) return money(0, base.currencyCode);

  const divisor = terms.isTaxInclusive ? 10_000 + terms.taxRateBps : 10_000;

  return money(
    Math.round((base.amountMicros * terms.taxRateBps) / divisor),
    base.currencyCode,
  );
};

/** The rate as a whole percentage string: 2300 → "23", 1250 → "12.5". */
export const taxRatePercent = (taxRateBps: number): string =>
  String(taxRateBps / 100);
