import type { FieldMetadata, ObjectMetadata } from '@fleeterp/contracts';
import { useQuery } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { orpc } from '@/lib/orpc';
import { getFieldTypeDefinition } from '@/modules/field/registry';
import { resolveLucideIcon } from '@/ui/data-display/lucideIcon';
import { Skeleton } from '@/ui/data-display/skeleton';
import { findActiveView } from '../../record-index/utils/findActiveView';
import type { LinkedRecord } from '../hooks/useLinkedRecords';

const SUMMARY_FIELD_COUNT = 6;

/**
 * What a card says about the record: the columns its own list screen shows by
 * default, which the catalogue already chose as what people scan that object
 * by. The name is the card's title and the number its link, so neither is
 * repeated, and a field pointing back at the page being read says nothing.
 */
const summaryFields = (
  target: ObjectMetadata,
  columns: string[],
  pageObjectName: string,
): FieldMetadata[] =>
  columns
    .map((name) => target.fields.find((field) => field.name === name))
    .filter(
      (field): field is FieldMetadata =>
        field !== undefined &&
        field.name !== target.labelIdentifierFieldName &&
        field.name !== 'recordNumber' &&
        field.relation?.targetObjectName !== pageObjectName,
    )
    .slice(0, SUMMARY_FIELD_COUNT);

export const LinkedRecordCard = ({
  linked,
  pageObjectName,
}: {
  linked: LinkedRecord;
  pageObjectName: string;
}) => {
  const Icon = resolveLucideIcon(linked.object.icon);
  const { data: record } = useQuery(
    orpc.records.get.queryOptions({
      input: {
        objectName: linked.object.namePlural,
        recordId: linked.recordId,
      },
    }),
  );
  const { data: views } = useQuery(
    orpc.views.listForObject.queryOptions({
      input: { objectName: linked.object.namePlural },
    }),
  );

  const columns = (findActiveView(views, undefined)?.fields ?? [])
    .filter((column) => column.isVisible)
    .sort((a, b) => a.position - b.position)
    .map((column) => column.fieldName);
  const fields = summaryFields(linked.object, columns, pageObjectName);

  return (
    <section className="rounded-lg border border-border bg-card">
      <header className="flex h-head items-center gap-2 border-b border-border px-4">
        <Icon className="size-4 shrink-0 text-muted-foreground" />
        <div className="min-w-0 flex-1">
          <p className="text-caption text-muted-foreground">
            {linked.field.label}
          </p>
          <Link
            className="block truncate font-semibold hover:underline"
            params={{
              objectSlug: linked.object.namePlural,
              recordId: linked.recordId,
            }}
            to="/$objectSlug/$recordId"
          >
            {linked.label}
          </Link>
        </div>
        {typeof record?.recordNumber === 'string' &&
          record.recordNumber !== linked.label && (
            <span className="shrink-0 font-mono text-caption text-muted-foreground">
              {record.recordNumber}
            </span>
          )}
      </header>

      {record === undefined ? (
        <div className="space-y-2 p-4">
          <Skeleton className="h-4 w-2/3" />
          <Skeleton className="h-4 w-1/2" />
        </div>
      ) : (
        <dl className="grid grid-cols-2 gap-x-4 gap-y-3 p-4">
          {fields.map((field) => {
            const { Display } = getFieldTypeDefinition(field.type);

            return (
              <div className="min-w-0 space-y-0.5" key={field.id}>
                <dt className="text-caption text-muted-foreground">
                  {field.label}
                </dt>
                <dd className="truncate text-body">
                  <Display field={field} value={record[field.name]} />
                </dd>
              </div>
            );
          })}
        </dl>
      )}
    </section>
  );
};
