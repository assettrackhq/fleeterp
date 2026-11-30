import type { View } from '@fleeterp/contracts';

/**
 * The view a list screen is showing: the one named in the URL, or the object's
 * default. Pure, so the route loader and the component resolve it identically.
 */
export const findActiveView = (
  views: View[] | undefined,
  viewId: string | undefined,
): View | undefined =>
  viewId === undefined
    ? views?.find((candidate) => candidate.isDefault)
    : views?.find((candidate) => candidate.id === viewId);
