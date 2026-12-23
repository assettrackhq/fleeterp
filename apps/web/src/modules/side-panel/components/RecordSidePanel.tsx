import { useQuery } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { SquareArrowOutUpRightIcon, XIcon } from 'lucide-react';
import { orpc } from '@/lib/orpc';
import { getFieldTypeDefinition } from '@/modules/field/registry';
import { recordLabel } from '@/modules/object-metadata/utils/recordLabel';
import { Skeleton } from '@/ui/data-display/skeleton';
import { Button } from '@/ui/input/button';
import { useObjectCatalogue } from '../../object-metadata/hooks/useObjectCatalogue';
import { useSidePanelStore } from '../stores/sidePanelStore';

const PREVIEW_FIELD_LIMIT = 10;

/**
 * A record without leaving the list. The dispatcher's most repeated question is
 * "what is this row?", and answering it with a full navigation costs the list
 * position, the scroll offset and the selection.
 */
export const RecordSidePanel = () => {
  const target = useSidePanelStore((state) => state.target);
  const close = useSidePanelStore((state) => state.close);
  const objects = useObjectCatalogue();

  const object = objects.find(
    (candidate) => candidate.namePlural === target?.objectName,
  );

  const { data: record, isPending } = useQuery({
    ...orpc.records.get.queryOptions({
      input: {
        objectName: target?.objectName ?? '',
        recordId: target?.recordId ?? '',
      },
    }),
    enabled: target !== null,
  });

  if (target === null || object === undefined) return null;

  const fields = [...object.fields]
    .filter((field) => !field.isSystem)
    .sort((a, b) => a.position - b.position)
    .slice(0, PREVIEW_FIELD_LIMIT);

  return (
    // A column beside the list where there is room for one; on a phone the same
    // panel covers the screen, because 320px of preview next to 375px of list
    // would be neither.
    <aside className="fixed inset-0 z-40 flex flex-col bg-card md:static md:w-80 md:shrink-0 md:border-l md:border-border">
      <header className="flex items-start gap-2 border-b border-border px-4 py-3">
        <div className="min-w-0 flex-1">
          <p className="text-caption text-muted-foreground">
            {object.labelSingular}
          </p>
          <h2 className="truncate text-title font-semibold">
            {recordLabel(object, record, '…')}
          </h2>
        </div>
        <Button
          aria-label="Close panel"
          onClick={close}
          size="icon-sm"
          variant="ghost"
        >
          <XIcon />
        </Button>
      </header>

      {isPending ? (
        <div className="space-y-2 p-4">
          <Skeleton className="h-6 w-full" />
          <Skeleton className="h-6 w-full" />
          <Skeleton className="h-6 w-2/3" />
        </div>
      ) : (
        <dl className="min-h-0 flex-1 space-y-3 overflow-y-auto p-4">
          {fields.map((field) => {
            const { Display } = getFieldTypeDefinition(field.type);

            return (
              <div className="space-y-0.5" key={field.id}>
                <dt className="text-caption text-muted-foreground">
                  {field.label}
                </dt>
                <dd className="text-body">
                  <Display field={field} value={record?.[field.name]} />
                </dd>
              </div>
            );
          })}
        </dl>
      )}

      <div className="border-t border-border p-3">
        <Button asChild className="w-full" size="sm" variant="outline">
          <Link
            onClick={close}
            params={{
              objectSlug: object.namePlural,
              recordId: target.recordId,
            }}
            to="/$objectSlug/$recordId"
          >
            <SquareArrowOutUpRightIcon className="size-4" />
            Open full record
          </Link>
        </Button>
      </div>
    </aside>
  );
};
