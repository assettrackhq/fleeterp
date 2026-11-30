/**
 * Money arithmetic, in one place, in integers.
 *
 * CONTRIBUTING.md, rule 5: money is `{ amountMicros, currencyCode }` and no float ever
 * touches it. Every multiplication below therefore rounds once, at the end, and
 * every sum is integer addition — two lines that each round to the nearest toea
 * must add up to the same total the customer is asked for.
 */
export type Money = { amountMicros: number; currencyCode: string };

/**
 * Papua New Guinea. A workspace currency belongs on the workspace the day a
 * second country exists; until then a constant is honest and a column that
 * only ever holds one value is not.
 */
export const DEFAULT_CURRENCY = 'PGK';

/** GST in Papua New Guinea, observed on every document: 10%. */
export const GST_RATE = 0.1;

export const isMoney = (value: unknown): value is Money =>
  typeof value === 'object' &&
  value !== null &&
  typeof (value as Money).amountMicros === 'number' &&
  typeof (value as Money).currencyCode === 'string';

export const asMoney = (value: unknown): Money | null =>
  isMoney(value) ? value : null;

export const money = (
  amountMicros: number,
  currencyCode = DEFAULT_CURRENCY,
): Money => ({ amountMicros: Math.round(amountMicros), currencyCode });

export const multiply = (value: Money, factor: number): Money =>
  money(value.amountMicros * factor, value.currencyCode);

export const sum = (values: Money[], currencyCode = DEFAULT_CURRENCY): Money =>
  money(
    values.reduce((total, value) => total + value.amountMicros, 0),
    values[0]?.currencyCode ?? currencyCode,
  );
