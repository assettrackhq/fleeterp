import { getRouteApi } from '@tanstack/react-router';
import { PlusIcon } from 'lucide-react';
import { useState } from 'react';
import { client } from '@/lib/orpc';
import { getFieldTypeDefinition } from '@/modules/field/registry';
import { inSentence } from '@/modules/object-metadata/utils/inSentence';
import { useUpdateRecord } from '@/modules/record-mutations/hooks/useUpdateRecord';
import { Badge } from '@/ui/data-display/badge';
import { resolveLucideIcon } from '@/ui/data-display/lucideIcon';
import { Button } from '@/ui/input/button';
import { useObjectMetadata } from '../../object-metadata/hooks/useObjectMetadata';
import { useRecordPermissions } from '../../permissions/hooks/useRecordPermissions';
import { RecordFilterBar } from '../record-filter/RecordFilterBar';
import { RecordIndexContent } from './components/RecordIndexContent';
import { RecordIndexDialogs } from './components/RecordIndexDialogs';
import { RecordIndexToolbar } from './components/RecordIndexToolbar';
import { RecordViewTabs } from './components/RecordViewTabs';
import { useActiveView } from './hooks/useActiveView';
import { useRecordIndexQuery } from './hooks/useRecordIndexQuery';
import { useRecordIndexState } from './hooks/useRecordIndexState';
import { useRecordSelection } from './hooks/useRecordSelection';
import { useVisibleFields } from './hooks/useVisibleFields';
import { resolveRecordIndexQuery } from './utils/resolveRecordIndexQuery';

const route = getRouteApi('/_app/$objectSlug/');

/**
 * Every list screen in the application. `/customers`, `/assets`, `/sim-cards`
 * and every object added later render through this one component — which is the
 * entire return on the metadata design.
 */
export const RecordIndexPage = () => {
  const { objectSlug } = route.useParams();
  const navigate = route.useNavigate();
  const object = useObjectMetadata(objectSlug);
  const view = useActiveView(object, route.useSearch().viewId);
  const listState = useRecordIndexState(view);
  const { search, filters, sorts, hiddenFields, layout } = listState;

  const { canCreate, canUpdate, canDelete } = useRecordPermissions(
    object.namePlural,
  );

  // ⌘K "New customer" navigates here with ?create, so the dialog can be deep
  // linked; the flag is cleared as soon as it is consumed.
  const [isCreating, setIsCreating] = useState(search.create === true);
  const [pendingDeleteIds, setPendingDeleteIds] = useState<string[]>([]);
  const [isImporting, setIsImporting] = useState(false);

  const updateRecord = useUpdateRecord();

  const visibleFields = useVisibleFields(object, view).filter(
    (field) => !hiddenFields.includes(field.name),
  );

  // A board needs something to make columns from; which field types can supply
  // that is the registry's call, not this screen's. The first such field is the
  // default and `groupBy` in the URL overrides it.
  const groupableFields = object.fields.filter(
    (field) =>
      !field.isSystem && getFieldTypeDefinition(field.type).supportsGrouping,
  );
  const groupByField =
    groupableFields.find((field) => field.name === search.groupBy) ??
    groupableFields[0];

  const listQuery = resolveRecordIndexQuery({
    objectName: object.namePlural,
    search,
    view,
  });
  const { records, isPending, hasNextPage, isFetchingNextPage, fetchNextPage } =
    useRecordIndexQuery(listQuery);

  const selection = useRecordSelection(records);

  const openRecord = (recordId: string) => {
    void navigate({
      to: '/$objectSlug/$recordId',
      params: { objectSlug, recordId },
    });
  };

  const ObjectIcon = resolveLucideIcon(object.icon);

  return (
    <div className="flex h-full min-h-0 flex-col gap-3">
      <header className="space-y-3">
        <div className="flex min-h-control flex-wrap items-center gap-2">
          <ObjectIcon className="size-5 shrink-0 text-muted-foreground" />
          <h1 className="text-title font-semibold tracking-tight">
            {object.labelPlural}
          </h1>
          <Badge variant="muted">
            {records.length}
            {hasNextPage ? '+' : ''}
          </Badge>

          <RecordViewTabs object={object} />

          {canCreate && (
            <Button className="ml-auto" onClick={() => setIsCreating(true)}>
              <PlusIcon />
              New {inSentence(object.labelSingular)}
            </Button>
          )}
        </div>

        <div className="space-y-2">
          <RecordIndexToolbar
            canCreate={canCreate}
            canGroup={groupByField !== undefined}
            hiddenFieldNames={hiddenFields}
            layout={layout}
            object={object}
            onImport={() => setIsImporting(true)}
            // The list as filtered, in the columns it shows.
            onExport={(options) =>
              client.exports.records({
                ...listQuery,
                fieldNames: visibleFields.map((field) => field.name),
                ...options,
              })
            }
            onSearchChange={listState.setSearchText}
            onLayoutChange={listState.setLayout}
            onSortsChange={listState.setSorts}
            onToggleField={listState.toggleField}
            search={search.search ?? ''}
            sortableFields={object.fields.filter((field) => !field.isSystem)}
            sorts={sorts}
          />

          <RecordFilterBar
            filters={filters}
            object={object}
            onChange={listState.setFilters}
          />
        </div>
      </header>

      <RecordIndexContent
        canEdit={canUpdate}
        groupByField={groupByField}
        hasMore={hasNextPage}
        isPending={isPending}
        layout={layout}
        object={object}
        onCellCommit={(recordId, fieldName, value) =>
          updateRecord.mutate({
            objectName: object.namePlural,
            recordId,
            values: { [fieldName]: value },
          })
        }
        onClearSelection={selection.clear}
        onDelete={canDelete ? setPendingDeleteIds : null}
        onOpen={openRecord}
        onReachEnd={() => {
          if (hasNextPage && !isFetchingNextPage) {
            void fetchNextPage();
          }
        }}
        onSortChange={listState.toggleSort}
        onToggleAll={selection.toggleAll}
        onToggleSelected={selection.toggle}
        records={records}
        selectedIds={selection.selectedIds}
        sorts={sorts}
        visibleFields={visibleFields}
      />

      <RecordIndexDialogs
        isCreating={isCreating}
        isImporting={isImporting}
        object={object}
        onCreated={openRecord}
        onCreatingChange={(open) => {
          setIsCreating(open);

          if (!open) listState.clearCreateFlag();
        }}
        onDeleteIdsChange={setPendingDeleteIds}
        onDeleted={selection.clear}
        onImportingChange={setIsImporting}
        pendingDeleteIds={pendingDeleteIds}
      />
    </div>
  );
};
