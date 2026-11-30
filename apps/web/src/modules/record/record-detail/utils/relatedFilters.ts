import type { ViewFilter } from '@fleeterp/contracts';
import type { InverseRelation } from '../hooks/useInverseRelations';

/**
 * The records pointing at this one, as the filter the list screen would use —
 * which is what makes "View all" a link rather than a second, differently
 * written query.
 */
export const relatedFilters = (
  relation: InverseRelation,
  recordId: string,
): ViewFilter[] => [
  {
    id: `related-${relation.field.name}`,
    fieldName: relation.field.name,
    operator: 'isAnyOf',
    value: [recordId],
  },
];
