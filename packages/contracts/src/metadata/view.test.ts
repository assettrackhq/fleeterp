import { describe, expect, it } from 'vitest';

import { isFilterComplete, viewFilterSchema } from './view';

/**
 * A half-filled filter is the normal state of the filter bar: the user picks a
 * field, then an operator, then types. Sending that to the server produced a
 * 400 the UI had no way to explain, so the client asks this first.
 */
const filter = (value: unknown, operator = 'is'): unknown => ({
  id: 'f1',
  fieldName: 'jobDate',
  operator,
  value,
});

describe('isFilterComplete', () => {
  const parse = (input: unknown) => viewFilterSchema.parse(input);

  it('is false while the value is still empty', () => {
    expect(isFilterComplete(parse(filter('')))).toBe(false);
    expect(isFilterComplete(parse(filter(null)))).toBe(false);
  });

  it('is true once a scalar operator has its value', () => {
    expect(isFilterComplete(parse(filter('2026-09-16')))).toBe(true);
  });

  it('needs both bounds of a range', () => {
    expect(isFilterComplete(parse(filter(['2026-01-01'], 'between')))).toBe(
      false,
    );
    expect(
      isFilterComplete(parse(filter(['2026-01-01', null], 'between'))),
    ).toBe(false);
    expect(
      isFilterComplete(parse(filter(['2026-01-01', '2026-06-30'], 'between'))),
    ).toBe(true);
  });

  it('needs at least one value in a list', () => {
    expect(isFilterComplete(parse(filter([], 'isAnyOf')))).toBe(false);
    expect(isFilterComplete(parse(filter([null], 'isAnyOf')))).toBe(false);
    expect(isFilterComplete(parse(filter(['active'], 'isAnyOf')))).toBe(true);
  });

  it('is true for an operator that takes no value at all', () => {
    expect(isFilterComplete(parse(filter(null, 'isEmpty')))).toBe(true);
  });
});
