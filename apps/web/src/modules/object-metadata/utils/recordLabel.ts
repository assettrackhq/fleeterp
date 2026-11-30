import type { ObjectMetadata } from '@fleeterp/contracts';

/**
 * What to call a record on screen. Every object nominates one field as its
 * label identifier, so the title of a detail page, the heading of the side
 * panel, a board card and a row in a related list are all the same question
 * asked of different metadata.
 *
 * A blank identifier counts as absent: a customer saved with an empty name
 * would otherwise render a heading of nothing at all, and the caller's fallback
 * (an id, a dash) is at least something to click.
 */
export const recordLabel = (
  object: Pick<ObjectMetadata, 'labelIdentifierFieldName'>,
  record: Record<string, unknown> | undefined,
  fallback: string,
): string => {
  const value = record?.[object.labelIdentifierFieldName];

  if (value === null || value === undefined || value === '') return fallback;

  return String(value);
};
