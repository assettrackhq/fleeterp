import { FIELD_TYPES } from '@fleeterp/contracts';
import { describe, expect, it } from 'vitest';

import { getFieldTypeDefinition } from './registry';

/**
 * That every type has an entry is the compiler's job — the registry is
 * `satisfies Record<FieldType, …>`. What it cannot check is a value that is
 * well-typed and still wrong.
 */
describe('the field type registry', () => {
  // A zero-width column is a field that is on the table and cannot be seen.
  it.each(FIELD_TYPES)('%s opens at a visible width', (type) => {
    expect(getFieldTypeDefinition(type).defaultColumnWidth).toBeGreaterThan(0);
  });

  it('only lets a type be grouped if a board can make columns from it', () => {
    // A board column is a value with a fixed, known set — anything else would
    // produce one column per row.
    expect(getFieldTypeDefinition('SELECT').supportsGrouping).toBe(true);
    expect(getFieldTypeDefinition('TEXT').supportsGrouping).toBe(false);
    expect(getFieldTypeDefinition('DATE_TIME').supportsGrouping).toBe(false);
  });
});
