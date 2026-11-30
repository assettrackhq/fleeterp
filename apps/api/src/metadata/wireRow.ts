import type { FieldMetadata, FieldType } from '@fleeterp/contracts';

import type { ObjectDefinition } from './metadataService';
import type { AnyRow } from './row';

/** One value, converted the way `toWireRows` converts whole rows. */
export const toWireValue = (
  field: Pick<FieldMetadata, 'type'>,
  value: unknown,
): unknown => {
  if (!(value instanceof Date)) return value;

  const iso = value.toISOString();

  return field.type === 'DATE' ? iso.slice(0, 10) : iso;
};

/**
 * Dates cross the wire as ISO 8601 strings — the shape every Display component
 * reads. Drizzle returns `Date` objects and oRPC carries them faithfully, which
 * is exactly the problem: the client's value guards reject a Date and every
 * timestamp renders as a dash.
 *
 * A `DATE` field is truncated to the day, so formatting it in a timezone behind
 * UTC cannot move it to the previous one.
 *
 * The types are indexed once per page rather than searched per cell: a fifty
 * row page of a thirty column object is 1,500 lookups, and a linear scan of the
 * field list for each of them is the kind of quadratic that only shows up on
 * the widest object in the catalogue.
 */
export const toWireRows = (
  object: ObjectDefinition,
  rows: AnyRow[],
): AnyRow[] => {
  const typeByField = new Map<string, FieldType>(
    object.fields.map((field) => [field.name, field.type]),
  );

  return rows.map((row) =>
    Object.fromEntries(
      Object.entries(row).map(([name, value]) => [
        name,
        toWireValue({ type: typeByField.get(name) ?? 'TEXT' }, value),
      ]),
    ),
  );
};

export const toWireRow = (object: ObjectDefinition, row: AnyRow): AnyRow =>
  toWireRows(object, [row])[0] ?? row;
