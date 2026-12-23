import type { RecordRow, ViewSort } from '@fleeterp/contracts';
import { useQuery } from '@tanstack/react-query';
import { PlusIcon, Trash2Icon } from 'lucide-react';
import { useState } from 'react';
import { orpc } from '@/lib/orpc';
import { inSentence } from '@/modules/object-metadata/utils/inSentence';
import { DeleteRecordsDialog } from '@/modules/record-mutations/components/DeleteRecordsDialog';
import { RecordCreateDialog } from '@/modules/record-mutations/components/RecordCreateDialog';
import { useUpdateRecord } from '@/modules/record-mutations/hooks/useUpdateRecord';
import { Skeleton } from '@/ui/data-display/skeleton';
import { Button } from '@/ui/input/button';
import { useRecordPermissions } from '../../../permissions/hooks/useRecordPermissions';
import { cycleSort } from '../../record-sort/utils/cycleSort';
import { RecordTable } from '../../record-table/RecordTable';
import type { InverseRelation } from '../hooks/useInverseRelations';
import { relatedFilters } from '../utils/relatedFilters';
import { RelatedSectionHeader } from './RelatedSectionHeader';

// note: one page, the most the API returns per request. A document with more
// lines than this shows its first 200 here and all of them under "View all";
// paging here would be the record table's `onReachEnd`.
const LINE_LIMIT = 200;
const MAX_VISIBLE_ROWS = 10;

// Twenty's convention: a `position` field is the order the user put the rows
// in, so it is how they are listed and where a new one goes.
const POSITION_FIELD = 'position';

/**
 * The records that belong to this one — a quotation's lines, a product's level
 * prices — as the same table the list screen uses, edited in place. Adding one
 * opens the object's create form with the parent already chosen.
 */
export const RelatedRecordTable = ({
  relation,
  recordId,
}: {
  relation: InverseRelation;
  recordId: string;
}) => {
  const { object, field: parentField } = relation;
  const { canCreate, canUpdate, canDelete } = useRecordPermissions(
    object.namePlural,
  );
  const updateRecord = useUpdateRecord();
  const hasPosition = object.fields.some(
    (field) => field.name === POSITION_FIELD,
  );

  const [sorts, setSorts] = useState<ViewSort[]>(
    hasPosition ? [{ fieldName: POSITION_FIELD, direction: 'asc' }] : [],
  );
  const [selectedIds, setSelectedIds] = useState<ReadonlySet<string>>(
    new Set(),
  );
  const [isCreating, setIsCreating] = useState(false);
  const [pendingDeleteIds, setPendingDeleteIds] = useState<string[]>([]);

  const filters = relatedFilters(relation, recordId);
  const { data, isPending } = useQuery(
    orpc.records.list.queryOptions({
      input: {
        objectName: object.namePlural,
        filters,
        sorts,
        limit: LINE_LIMIT,
      },
    }),
  );
  const records = (data?.records ?? []) as RecordRow[];

  // The parent is the page itself and the number says nothing a row's place
  // does not, so neither is a column.
  const columns = object.fields.filter(
    (field) =>
      !field.isSystem &&
      field.name !== parentField.name &&
      field.name !== 'recordNumber',
  );

  const nextPosition =
    records.reduce(
      (highest, record) => Math.max(highest, Number(record.position) || 0),
      0,
    ) + 1;

  const toggleSelected = (id: string) =>
    setSelectedIds((previous) => {
      const next = new Set(previous);

      if (!next.delete(id)) next.add(id);

      return next;
    });

  const visibleRows = Math.min(records.length, MAX_VISIBLE_ROWS);

  return (
    <section className="overflow-hidden rounded-lg border border-border bg-card">
      <RelatedSectionHeader
        count={data === undefined ? undefined : String(records.length)}
        filters={filters}
        relation={relation}
      >
        {canDelete && selectedIds.size > 0 && (
          <Button
            onClick={() => setPendingDeleteIds([...selectedIds])}
            size="sm"
            variant="ghost"
          >
            <Trash2Icon />
            Delete {selectedIds.size}
          </Button>
        )}
        {canCreate && (
          <Button onClick={() => setIsCreating(true)} size="sm" variant="ghost">
            <PlusIcon />
            Add
          </Button>
        )}
      </RelatedSectionHeader>

      {isPending && (
        <div className="space-y-2 p-4">
          <Skeleton className="h-5 w-2/3" />
          <Skeleton className="h-5 w-1/2" />
        </div>
      )}

      {!isPending && records.length === 0 && (
        <p className="px-4 py-6 text-center text-label text-muted-foreground">
          No {inSentence(object.labelPlural)} yet
        </p>
      )}

      {records.length > 0 && (
        <div
          className="[&>div]:rounded-none [&>div]:border-0"
          style={{
            height: `calc(var(--record-table-header-height) + var(--record-table-row-height) * ${visibleRows})`,
          }}
        >
          <RecordTable
            canEdit={canUpdate}
            labelIdentifierFieldName={object.labelIdentifierFieldName}
            objectName={object.namePlural}
            onCellCommit={(id, fieldName, value) =>
              updateRecord.mutate({
                objectName: object.namePlural,
                recordId: id,
                values: { [fieldName]: value },
              })
            }
            onDelete={canDelete ? setPendingDeleteIds : null}
            onReachEnd={() => undefined}
            // The row is edited where it stands, so a click must not take it
            // anywhere: opening one is in the row's own menu.
            onRowClick={() => undefined}
            onSortChange={(fieldName) =>
              setSorts((previous) => cycleSort(previous, fieldName))
            }
            onToggleAll={() =>
              setSelectedIds((previous) =>
                previous.size === records.length
                  ? new Set()
                  : new Set(records.map((record) => record.id)),
              )
            }
            onToggleSelected={toggleSelected}
            records={records}
            selectedIds={selectedIds}
            sorts={sorts}
            visibleFields={columns}
          />
        </div>
      )}

      {isCreating && (
        <RecordCreateDialog
          object={object}
          onCreated={() => undefined}
          onOpenChange={setIsCreating}
          open
          presetValues={{
            [parentField.name]: recordId,
            ...(hasPosition ? { [POSITION_FIELD]: nextPosition } : {}),
          }}
        />
      )}

      <DeleteRecordsDialog
        objectLabel={
          pendingDeleteIds.length === 1
            ? object.labelSingular
            : object.labelPlural
        }
        objectName={object.namePlural}
        onDeleted={() => setSelectedIds(new Set())}
        onOpenChange={(open) => {
          if (!open) setPendingDeleteIds([]);
        }}
        open={pendingDeleteIds.length > 0}
        recordIds={pendingDeleteIds}
      />
    </section>
  );
};
