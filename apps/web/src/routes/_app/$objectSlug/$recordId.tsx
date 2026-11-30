import { createFileRoute } from '@tanstack/react-router';
import { orpc } from '@/lib/orpc';
import { pageHead } from '@/lib/pageHead';
import { objectCatalogueQueryOptions } from '@/modules/object-metadata/hooks/useObjectCatalogue';
import { recordLabel } from '@/modules/object-metadata/utils/recordLabel';
import { RecordDetailPage } from '@/modules/record/record-detail/RecordDetailPage';

export const Route = createFileRoute('/_app/$objectSlug/$recordId')({
  loader: async ({ context, params }) => {
    const [objects, record] = await Promise.all([
      context.queryClient.ensureQueryData(objectCatalogueQueryOptions()),
      context.queryClient.ensureQueryData(
        orpc.records.get.queryOptions({
          input: { objectName: params.objectSlug, recordId: params.recordId },
        }),
      ),
    ]);

    return {
      object: objects.find(
        (candidate) => candidate.namePlural === params.objectSlug,
      ),
      record,
    };
  },
  // A bookmarked record should say which record it is, the way the screen does:
  // the label identifier first, then what kind of thing it is.
  head: ({ loaderData, params }) => {
    const object = loaderData?.object;
    const label =
      object === undefined
        ? params.recordId
        : recordLabel(object, loaderData?.record, params.recordId);

    return pageHead(
      object === undefined ? label : `${label} · ${object.labelPlural}`,
    );
  },
  component: RecordDetailPage,
});
