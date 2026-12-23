import type { FieldMetadata, RecordRow } from '@fleeterp/contracts';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from '@tanstack/react-router';
import { orpc } from '@/lib/orpc';
import { getFieldTypeDefinition } from '@/modules/field/registry';
import { inSentence } from '@/modules/object-metadata/utils/inSentence';
import { recordLabel } from '@/modules/object-metadata/utils/recordLabel';
import { Skeleton } from '@/ui/data-display/skeleton';
import type { InverseRelation } from '../hooks/useInverseRelations';
import { relatedFilters } from '../utils/relatedFilters';
import { RelatedSectionHeader } from './RelatedSectionHeader';

export type RelatedRecordListProps = {
  relation: InverseRelation;
  recordId: string;
};

const PREVIEW_LIMIT = 5;
// One row past the preview, so the header can say "5+" without a count query —
// the same trick the list screen uses.
const PROBE_LIMIT = PREVIEW_LIMIT + 1;
const SUMMARY_FIELD_COUNT = 3;

const isSummaryField = (
  field: FieldMetadata,
  relation: InverseRelation,
): boolean =>
  !field.isSystem &&
  field.name !== relation.field.name &&
  field.name !== relation.object.labelIdentifierFieldName;

export const RelatedRecordList = ({
  relation,
  recordId,
}: RelatedRecordListProps) => {
  const navigate = useNavigate();
  const filters = relatedFilters(relation, recordId);

  const { data, isPending } = useQuery(
    orpc.records.list.queryOptions({
      input: {
        objectName: relation.object.namePlural,
        filters,
        sorts: [],
        limit: PROBE_LIMIT,
      },
    }),
  );

  const loaded = (data?.records ?? []) as RecordRow[];
  const hasMore = loaded.length > PREVIEW_LIMIT;
  const records = loaded.slice(0, PREVIEW_LIMIT);
  const summaryFields = relation.object.fields
    .filter((field) => isSummaryField(field, relation))
    .slice(0, SUMMARY_FIELD_COUNT);

  return (
    <section className="overflow-hidden rounded-lg border border-border bg-card">
      <RelatedSectionHeader
        count={
          data === undefined
            ? undefined
            : `${records.length}${hasMore ? '+' : ''}`
        }
        filters={filters}
        relation={relation}
      />

      {isPending && (
        <div className="space-y-2 p-4">
          <Skeleton className="h-5 w-2/3" />
          <Skeleton className="h-5 w-1/2" />
        </div>
      )}

      {!isPending && records.length === 0 && (
        <p className="px-4 py-6 text-center text-label text-muted-foreground">
          No {inSentence(relation.object.labelPlural)} linked yet
        </p>
      )}

      <ul>
        {records.map((record) => (
          <li
            className="border-b border-border/60 last:border-b-0"
            key={record.id}
          >
            <button
              className="flex min-h-row w-full items-center gap-4 px-4 py-1 text-left text-label transition-colors hover:bg-muted"
              onClick={() =>
                void navigate({
                  to: '/$objectSlug/$recordId',
                  params: {
                    objectSlug: relation.object.namePlural,
                    recordId: record.id,
                  },
                })
              }
              type="button"
            >
              <span className="min-w-0 flex-1 truncate font-medium">
                {recordLabel(relation.object, record, record.id)}
              </span>

              {summaryFields.map((field) => {
                const { Display } = getFieldTypeDefinition(field.type);

                return (
                  <span
                    className="hidden w-36 shrink-0 truncate text-muted-foreground sm:block"
                    key={field.id}
                  >
                    <Display field={field} value={record[field.name]} />
                  </span>
                );
              })}
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
};
