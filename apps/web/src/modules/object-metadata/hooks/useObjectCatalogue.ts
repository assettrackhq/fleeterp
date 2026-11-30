import type { ObjectMetadata } from '@fleeterp/contracts';
import { useSuspenseQuery } from '@tanstack/react-query';
import { orpc } from '@/lib/orpc';

/**
 * The catalogue is loaded once at boot and read from the cache everywhere else.
 * `staleTime: Infinity` is deliberate: metadata changes when an administrator
 * edits it, and that flow invalidates this key explicitly.
 */
export const objectCatalogueQueryOptions = () =>
  orpc.metadata.listObjects.queryOptions({
    input: {},
    staleTime: Number.POSITIVE_INFINITY,
  });

export const useObjectCatalogue = (): ObjectMetadata[] =>
  useSuspenseQuery(objectCatalogueQueryOptions()).data;
