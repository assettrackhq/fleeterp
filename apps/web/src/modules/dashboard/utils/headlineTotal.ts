import type { ObjectBreakdown } from '@fleeterp/contracts';

/**
 * How many rows of one object stand in any of the given statuses.
 *
 * "Open job forms" is not a status — it is prepared, signed and programmed
 * added together, which is how the legacy list screen counts it. A status the
 * object does not have contributes nothing rather than throwing: the set is
 * metadata, and this is a question asked of it.
 */
export const headlineTotal = (
  breakdown: ObjectBreakdown,
  statuses: string[],
): number =>
  breakdown.statuses
    .filter((status) => statuses.includes(status.value))
    .reduce((sum, status) => sum + status.count, 0);
