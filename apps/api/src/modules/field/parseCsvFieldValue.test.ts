import type { FieldMetadata } from '@fleeterp/contracts';
import { describe, expect, it } from 'vitest';
import { parseCsvFieldValue } from './parseCsvFieldValue';

const field = (type: FieldMetadata['type']): FieldMetadata => ({
  id: 'value',
  objectMetadataId: 'object',
  name: 'value',
  label: 'Value',
  description: null,
  type,
  icon: null,
  isNullable: true,
  isUnique: false,
  isSystem: false,
  isReadOnly: false,
  isSearchable: false,
  defaultValue: null,
  options: null,
  relation: null,
  position: 0,
});

describe('parseCsvFieldValue', () => {
  it('converts numeric and boolean cells without losing false or zero', () => {
    expect(parseCsvFieldValue(field('NUMBER'), '0')).toBe(0);
    expect(parseCsvFieldValue(field('BOOLEAN'), 'false')).toBe(false);
    expect(parseCsvFieldValue(field('BOOLEAN'), 'yes')).toBe(true);
  });

  it('parses composite JSON values', () => {
    expect(
      parseCsvFieldValue(
        field('CURRENCY'),
        '{"amountMicros":100,"currencyCode":"PGK"}',
      ),
    ).toEqual({ amountMicros: 100, currencyCode: 'PGK' });
  });
});
