import type { FieldMetadata } from '@fleeterp/contracts';

/** The mapping value for a column the import should ignore. */
export const SKIP = '__skip';

// A header matches a field when the labels agree once case and spacing are
// ignored — "Business Name" and "businessName" are the same column.
const normalise = (value: string): string =>
  value.toLowerCase().replaceAll(/[^a-z0-9]/g, '');

/**
 * The first guess at which field each CSV column feeds. Wrong guesses are cheap
 * — the dialog shows every column with its mapping before anything is written.
 */
export const mapColumnsToFields = (
  header: string[],
  fields: FieldMetadata[],
): Record<number, string> =>
  Object.fromEntries(
    header.map((column, index) => [
      index,
      fields.find(
        (field) =>
          normalise(field.label) === normalise(column) ||
          normalise(field.name) === normalise(column),
      )?.name ?? SKIP,
    ]),
  );
