import type { SeedField } from './fields';

/**
 * The option sets more than one object uses.
 *
 * A select option list is data, and the same list written twice is two lists
 * that will disagree. A list that grows attributes of its own — the price
 * levels, the asset types, the task types — stops being one of these and
 * becomes a catalogue object (masterData.ts). Observed in the legacy system on
 * 2026-09-26.
 */
type Options = NonNullable<SeedField['options']>;

export const uomOptions: Options = [
  { value: 'pcs', label: 'PCS', tone: 'neutral' },
  { value: 'unit', label: 'UNIT', tone: 'neutral' },
  { value: 'ctn', label: 'CTN', tone: 'neutral' },
  { value: 'set', label: 'SET', tone: 'neutral' },
  { value: 'month', label: 'MONTH', tone: 'neutral' },
  { value: 'year', label: 'YEAR', tone: 'neutral' },
  { value: 'mtr', label: 'MTR', tone: 'neutral' },
];

/** How often a subscription raises its next invoice. */
export const intervalOptions: Options = [
  { value: 'daily', label: 'Daily', tone: 'neutral' },
  { value: 'weekly', label: 'Weekly', tone: 'neutral' },
  { value: 'biweekly', label: 'Biweekly', tone: 'neutral' },
  { value: 'monthly', label: 'Monthly', tone: 'neutral' },
  { value: 'bimonthly', label: 'Bimonthly', tone: 'neutral' },
  { value: 'quarterly', label: 'Quarterly', tone: 'neutral' },
  { value: 'semiannually', label: 'Semiannually', tone: 'neutral' },
  { value: 'annually', label: 'Annually', tone: 'neutral' },
];
