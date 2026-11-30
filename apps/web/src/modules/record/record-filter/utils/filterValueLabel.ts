import type { FieldMetadata } from '@fleeterp/contracts';
import { isDefined } from '@fleeterp/shared';
import { fieldValueToText } from '@/modules/field/utils/fieldValueToText';

const MAX_LISTED_VALUES = 2;

/**
 * A chip-sized rendering of a filter's value.
 *
 * It goes through the field's own text renderer, so a status filter reads
 * "Archived" rather than the stored `archived`. Relations are the one value the
 * field cannot render alone — the filter stores an id — so the chip passes in
 * the labels it resolved.
 */
export const filterValueLabel = (
  field: FieldMetadata,
  value: unknown,
  labelsById: ReadonlyMap<string, string> = new Map(),
  // A range reads as a range: "1 Jan 2026 – 30 Jun 2026", not a list of two.
  separator = ', ',
): string => {
  if (!isDefined(value) || value === '') return '…';

  if (Array.isArray(value)) {
    if (value.length > MAX_LISTED_VALUES) return `${value.length} values`;

    return value
      .map((item) => filterValueLabel(field, item, labelsById))
      .join(separator);
  }

  if (typeof value === 'string') {
    const label = labelsById.get(value);

    if (label !== undefined) return label;
  }

  const text = fieldValueToText(field, value);

  return text === '' ? '…' : text;
};
