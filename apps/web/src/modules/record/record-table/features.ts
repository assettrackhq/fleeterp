import {
  columnSizingFeature,
  columnVisibilityFeature,
  rowSelectionFeature,
} from '@tanstack/react-table';

/**
 * TanStack Table 9 is opt-in per feature, and the column helper has to be built
 * from the same set as the table or `size` and friends are not in the type.
 *
 * Deliberately absent: sorting, filtering and pagination all happen on the
 * server (the client never holds the full result set), and grouping waits for
 * BOARD views.
 */
export const recordTableFeatures = {
  columnSizingFeature,
  columnVisibilityFeature,
  rowSelectionFeature,
} as const;

export type RecordTableFeatures = typeof recordTableFeatures;
