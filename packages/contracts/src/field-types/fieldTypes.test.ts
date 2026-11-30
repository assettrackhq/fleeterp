import { describe, expect, it } from 'vitest';

import { FIELD_TYPES } from './FieldType';
import { FILTER_OPERATORS_BY_FIELD_TYPE } from './filterOperators';
import { FIELD_VALUE_SCHEMAS } from './valueSchemas';

/**
 * The field type union is the spine: a type that exists in one of these tables
 * and not the others is a screen that renders an empty cell, or a filter the
 * server cannot build. `satisfies Record<FieldType, …>` makes a missing entry
 * or an unknown operator a compile error; what it cannot see is an entry that
 * is present and empty.
 */
describe('field types', () => {
  it.each(FIELD_TYPES)('%s has at least one filter operator', (type) => {
    expect(FILTER_OPERATORS_BY_FIELD_TYPE[type].length).toBeGreaterThan(0);
  });
});

describe('value schemas', () => {
  it('accepts an ISO day for DATE and refuses an instant', () => {
    expect(FIELD_VALUE_SCHEMAS.DATE.safeParse('2026-09-16').success).toBe(true);
    expect(
      FIELD_VALUE_SCHEMAS.DATE.safeParse('2026-09-16T10:00:00Z').success,
    ).toBe(false);
  });

  it('insists on an offset for DATE_TIME', () => {
    expect(
      FIELD_VALUE_SCHEMAS.DATE_TIME.safeParse('2026-09-16T10:00:00Z').success,
    ).toBe(true);
    expect(
      FIELD_VALUE_SCHEMAS.DATE_TIME.safeParse('2026-09-16 10:00:00').success,
    ).toBe(false);
  });

  it('takes a MONTH as YYYY-MM and nothing that is not a month', () => {
    expect(FIELD_VALUE_SCHEMAS.MONTH.safeParse('2026-10').success).toBe(true);
    expect(FIELD_VALUE_SCHEMAS.MONTH.safeParse('2026-13').success).toBe(false);
    expect(FIELD_VALUE_SCHEMAS.MONTH.safeParse('2026-10-01').success).toBe(
      false,
    );
  });

  it('holds money as integer minor units and a currency', () => {
    expect(
      FIELD_VALUE_SCHEMAS.CURRENCY.safeParse({
        amountMicros: 16_500_000,
        currencyCode: 'PGK',
      }).success,
    ).toBe(true);

    // A float amount is the bug this type exists to prevent.
    expect(
      FIELD_VALUE_SCHEMAS.CURRENCY.safeParse({
        amountMicros: 16.5,
        currencyCode: 'PGK',
      }).success,
    ).toBe(false);
  });

  it('checks an IMEI is fifteen digits and an ICCID is not one', () => {
    expect(FIELD_VALUE_SCHEMAS.IMEI.safeParse('356321123456789').success).toBe(
      true,
    );
    expect(
      FIELD_VALUE_SCHEMAS.IMEI.safeParse('8967503100071522157').success,
    ).toBe(false);
  });

  it('takes a relation as an id, not as a chip', () => {
    expect(
      FIELD_VALUE_SCHEMAS.RELATION_TO_ONE.safeParse(
        '8e2b0f3a-2f1f-4f0a-9a6e-1d2c3b4a5f60',
      ).success,
    ).toBe(true);

    expect(
      FIELD_VALUE_SCHEMAS.RELATION_TO_ONE.safeParse({
        id: '8e2b0f3a-2f1f-4f0a-9a6e-1d2c3b4a5f60',
        label: 'Coral Sea Logistics',
      }).success,
    ).toBe(false);
  });
});
