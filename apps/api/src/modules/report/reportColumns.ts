import { createHash } from 'node:crypto';

import type { FieldMetadata } from '@fleeterp/contracts';

import { getField, getObject } from '#/metadata/metadataService';

type ComputedType = Extract<
  FieldMetadata['type'],
  'CURRENCY' | 'NUMBER' | 'MONTH' | 'TEXT'
>;

/**
 * A report column borrows an existing field's metadata.
 *
 * It has to come from somewhere: the client renders a value through
 * `FIELD_TYPE_REGISTRY[field.type]`, and a status needs its options to know
 * that `deactivate` is grey. Borrowing the real field means a report cannot
 * drift from the object it reports on — rename a status, and the report renames
 * with it.
 *
 * `as` is the key in the row payload, which must be unique across the join:
 * two objects both have `status`. `label` overrides what the column is called
 * when the joined name reads better ("Customer", not "Business name").
 */
export type ReportColumn =
  | {
      object: string;
      field: string;
      as?: string;
      label?: string;
    }
  // A value the report works out — an aging bucket, a count, a month — that
  // no object stores, so there is no field to borrow. It gets metadata of its
  // own, of a type the client already renders.
  | {
      computed: ComputedType;
      as: string;
      label: string;
    };

// A column id has to be a uuid and has to stay the same between runs — the
// client keys its cells on it — so it is derived from the column's name.
const stableId = (name: string): string => {
  const hex = createHash('sha1').update(`report-column:${name}`).digest('hex');

  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-5${hex.slice(13, 16)}-8${hex.slice(17, 20)}-${hex.slice(20, 32)}`;
};

const computedField = (
  column: { computed: ComputedType; as: string; label: string },
  position: number,
): FieldMetadata => ({
  id: stableId(column.as),
  objectMetadataId: stableId('computed'),
  name: column.as,
  label: column.label,
  description: null,
  type: column.computed,
  icon: null,
  isNullable: true,
  isUnique: false,
  isSystem: false,
  isReadOnly: true,
  isSearchable: false,
  defaultValue: null,
  options: null,
  relation: null,
  position,
});

/**
 * Resolves the borrowed metadata for one report's columns.
 *
 * Renaming a field keeps its id, so a React key is stable across refetches and
 * a column that no longer exists fails loudly here rather than rendering blank.
 */
export const resolveColumns = async (
  workspaceId: string,
  columns: ReportColumn[],
): Promise<FieldMetadata[]> => {
  const resolved: FieldMetadata[] = [];

  for (const [position, column] of columns.entries()) {
    if ('computed' in column) {
      resolved.push(computedField(column, position));
      continue;
    }

    const object = await getObject(workspaceId, column.object);
    const field = getField(object, column.field);

    resolved.push({
      ...field,
      name: column.as ?? field.name,
      label: column.label ?? field.label,
      // Nothing on a report is editable, whatever the source field allows.
      isReadOnly: true,
      isSystem: false,
      position,
    });
  }

  return resolved;
};
