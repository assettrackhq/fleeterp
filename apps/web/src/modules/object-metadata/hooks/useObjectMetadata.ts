import type { ObjectMetadata } from '@fleeterp/contracts';
import { useObjectCatalogue } from './useObjectCatalogue';

/**
 * Resolves the `$objectSlug` route param. The slug is the object's
 * `namePlural`, which is also its API name — one string, so a URL and a request
 * cannot disagree.
 */
export const useObjectMetadata = (objectSlug: string): ObjectMetadata => {
  const objects = useObjectCatalogue();
  const object = objects.find(
    (candidate) => candidate.namePlural === objectSlug,
  );

  if (object === undefined) {
    throw new Error(`Unknown object "${objectSlug}"`);
  }

  return object;
};
