import type { FieldMetadata, ObjectMetadata, View } from '@fleeterp/contracts';
import { isDefined } from '@fleeterp/shared';
import { useMemo } from 'react';

// Without a saved view there is still a table to draw, so fall back to the
// first columns by metadata position rather than to nothing.
const DEFAULT_VISIBLE_FIELD_COUNT = 8;

/**
 * Which columns a list shows, and in what order, is a property of the active
 * View — a row a user can edit — not a constant in the code.
 */
export const useVisibleFields = (
  object: ObjectMetadata,
  view: View | undefined,
): FieldMetadata[] =>
  useMemo(() => {
    if (!isDefined(view)) {
      return [...object.fields]
        .sort((a, b) => a.position - b.position)
        .slice(0, DEFAULT_VISIBLE_FIELD_COUNT);
    }

    return view.fields
      .filter((viewField) => viewField.isVisible)
      .sort((a, b) => a.position - b.position)
      .flatMap((viewField) =>
        object.fields.filter((field) => field.name === viewField.fieldName),
      );
  }, [object.fields, view]);
