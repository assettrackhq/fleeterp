import { createFileRoute } from '@tanstack/react-router';
import { zodValidator } from '@tanstack/zod-adapter';
import { orpc } from '@/lib/orpc';
import { pageHead } from '@/lib/pageHead';
import { objectCatalogueQueryOptions } from '@/modules/object-metadata/hooks/useObjectCatalogue';
import { RecordIndexError } from '@/modules/record/record-index/components/RecordIndexError';
import { RecordIndexPage } from '@/modules/record/record-index/RecordIndexPage';
import { recordIndexQueryOptions } from '@/modules/record/record-index/recordIndexQueryOptions';
import { recordIndexSearchSchema } from '@/modules/record/record-index/recordIndexSearchSchema';
import { findActiveView } from '@/modules/record/record-index/utils/findActiveView';
import { resolveRecordIndexQuery } from '@/modules/record/record-index/utils/resolveRecordIndexQuery';

// One route for every object in the catalogue: /customers, /assets,
// /job-forms, /sim-cards. Adding an object adds zero routes.
export const Route = createFileRoute('/_app/$objectSlug/')({
  validateSearch: zodValidator(recordIndexSearchSchema),
  loaderDeps: ({ search }) => search,
  loader: async ({ context, params, deps }) => {
    // The view supplies the default filters and sort, so it has to be resolved
    // before the list query — otherwise the loader warms a cache entry with a
    // different sort than the one the screen then asks for. The catalogue comes
    // along because the screen suspends on it anyway, and because the title
    // below is the object's label rather than its slug.
    const [objects, views] = await Promise.all([
      context.queryClient.ensureQueryData(objectCatalogueQueryOptions()),
      context.queryClient.ensureQueryData(
        orpc.views.listForObject.queryOptions({
          input: { objectName: params.objectSlug },
        }),
      ),
    ]);

    await context.queryClient.ensureInfiniteQueryData(
      recordIndexQueryOptions(
        resolveRecordIndexQuery({
          objectName: params.objectSlug,
          search: deps,
          view: findActiveView(views, deps.viewId),
        }),
      ),
    );

    return {
      object: objects.find(
        (candidate) => candidate.namePlural === params.objectSlug,
      ),
    };
  },
  head: ({ loaderData, params }) =>
    pageHead(loaderData?.object?.labelPlural ?? params.objectSlug),
  component: RecordIndexPage,
  errorComponent: RecordIndexError,
});
