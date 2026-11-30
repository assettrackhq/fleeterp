import { describe, expect, it } from 'vitest';

import { fieldMetadataSchema } from './objectMetadata';

const base = {
  id: '8e2b0f3a-2f1f-4f0a-9a6e-1d2c3b4a5f60',
  objectMetadataId: '8e2b0f3a-2f1f-4f0a-9a6e-1d2c3b4a5f61',
  name: 'customerDivisionId',
  label: 'Division',
  description: null,
  type: 'RELATION_TO_ONE',
  icon: null,
  isNullable: true,
  isUnique: false,
  isSystem: false,
  isReadOnly: false,
  isSearchable: false,
  defaultValue: null,
  options: null,
  position: 3,
};

describe('relation metadata', () => {
  it('defaults an unscoped relation to null rather than undefined', () => {
    const parsed = fieldMetadataSchema.parse({
      ...base,
      relation: {
        targetObjectName: 'customer-divisions',
        targetFieldName: 'id',
        onDelete: 'SET_NULL',
      },
    });

    // Catalogue rows written before scopes existed have no `scope` key; the
    // client reads `relation.scope` on every relation field, so the shape has
    // to be the same either way.
    expect(parsed.relation?.scope).toBeNull();
  });

  it('keeps a scope it is given', () => {
    const parsed = fieldMetadataSchema.parse({
      ...base,
      relation: {
        targetObjectName: 'customer-divisions',
        targetFieldName: 'id',
        onDelete: 'SET_NULL',
        scope: { sourceFieldName: 'customerId', targetFieldName: 'customerId' },
      },
    });

    expect(parsed.relation?.scope).toEqual({
      sourceFieldName: 'customerId',
      targetFieldName: 'customerId',
    });
  });

  it('refuses a field name that is not a payload key', () => {
    expect(
      fieldMetadataSchema.safeParse({ ...base, name: 'customer_division_id' })
        .success,
    ).toBe(false);
  });
});
