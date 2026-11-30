import { z } from 'zod';
import {
  FILTER_OPERATORS,
  type FilterOperator,
  LIST_VALUE_OPERATORS,
  VALUELESS_OPERATORS,
} from '../field-types/filterOperators';

export const VIEW_TYPES = ['TABLE', 'BOARD', 'CALENDAR'] as const;

export const viewFilterSchema = z.object({
  // Identity, so the filter bar can render, reorder and edit a list of filters
  // that may legitimately contain two clauses on the same field.
  id: z.string(),
  fieldName: z.string(),
  operator: z.enum(FILTER_OPERATORS),
  value: z.unknown(),
});

/**
 * Whether a filter is ready to be sent.
 *
 * Picking a field creates the filter before its value exists, and a half-built
 * clause is not something the API should be asked to evaluate — `status isAnyOf
 * null` is a 400, not an empty result. The list screen applies only the
 * complete ones; the server still rejects anything malformed that reaches it.
 */
export const isFilterComplete = (filter: {
  operator: FilterOperator;
  value: unknown;
}): boolean => {
  if (VALUELESS_OPERATORS.some((operator) => operator === filter.operator)) {
    return true;
  }

  const isSet = (value: unknown): boolean =>
    value !== null && value !== undefined && value !== '';

  // `between` is the one operator that needs both of its slots: half a range
  // is not a narrower range, it is a 400.
  if (filter.operator === 'between') {
    return (
      Array.isArray(filter.value) &&
      filter.value.length === 2 &&
      filter.value.every(isSet)
    );
  }

  // A list filter is created before its first value exists, so an empty list —
  // or a list of empty slots — means "still being written", not "match none".
  if (LIST_VALUE_OPERATORS.some((operator) => operator === filter.operator)) {
    return (
      Array.isArray(filter.value) &&
      filter.value.length > 0 &&
      filter.value.every(isSet)
    );
  }

  return isSet(filter.value);
};

export const viewSortSchema = z.object({
  fieldName: z.string(),
  direction: z.enum(['asc', 'desc']),
});

export const viewFieldSchema = z.object({
  fieldName: z.string(),
  isVisible: z.boolean(),
  position: z.number().int(),
  width: z.number().int().nullable(),
});

// A view is the replacement for hardcoded status tabs: the tab bar on a list
// screen is just the views defined for that object.
export const viewSchema = z.object({
  id: z.uuid(),
  objectMetadataId: z.uuid(),
  name: z.string(),
  icon: z.string().nullable(),
  type: z.enum(VIEW_TYPES),
  position: z.number().int(),
  isDefault: z.boolean(),
  // null = shared with the workspace; set = private to one member.
  ownerId: z.uuid().nullable(),
  filters: z.array(viewFilterSchema),
  sorts: z.array(viewSortSchema),
  fields: z.array(viewFieldSchema),
  // BOARD / grouped TABLE only.
  groupByFieldName: z.string().nullable(),
});

export type ViewType = (typeof VIEW_TYPES)[number];
export type ViewFilter = z.infer<typeof viewFilterSchema>;
export type ViewSort = z.infer<typeof viewSortSchema>;
export type ViewField = z.infer<typeof viewFieldSchema>;
export type View = z.infer<typeof viewSchema>;
