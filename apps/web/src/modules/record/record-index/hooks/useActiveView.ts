import type { ObjectMetadata, View } from '@fleeterp/contracts';
import { useQuery } from '@tanstack/react-query';
import { orpc } from '@/lib/orpc';
import { findActiveView } from '../utils/findActiveView';

/**
 * The active view carries the columns, the filters and the sort, so a saved
 * view means something on a cold load and not only after a tab click.
 */
export const useActiveView = (
  object: ObjectMetadata,
  viewId: string | undefined,
): View | undefined => {
  const { data: views } = useQuery(
    orpc.views.listForObject.queryOptions({
      input: { objectName: object.namePlural },
    }),
  );

  return findActiveView(views, viewId);
};
