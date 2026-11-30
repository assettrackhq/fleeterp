import type { ObjectMetadata } from '@fleeterp/contracts';
import { DeleteRecordsDialog } from '@/modules/record-mutations/components/DeleteRecordsDialog';
import { RecordCreateDialog } from '@/modules/record-mutations/components/RecordCreateDialog';
import { ImportCsvDialog } from '../../../import-export/components/ImportCsvDialog';

/**
 * The three dialogs a list can open. They live together because none of them is
 * a screen — each is a detour the list returns from.
 */
export const RecordIndexDialogs = ({
  object,
  isCreating,
  isImporting,
  pendingDeleteIds,
  onCreated,
  onCreatingChange,
  onImportingChange,
  onDeleteIdsChange,
  onDeleted,
}: {
  object: ObjectMetadata;
  isCreating: boolean;
  isImporting: boolean;
  pendingDeleteIds: string[];
  onCreated: (recordId: string) => void;
  onCreatingChange: (isCreating: boolean) => void;
  onImportingChange: (isImporting: boolean) => void;
  onDeleteIdsChange: (recordIds: string[]) => void;
  onDeleted: () => void;
}) => (
  <>
    <RecordCreateDialog
      object={object}
      onCreated={onCreated}
      onOpenChange={onCreatingChange}
      open={isCreating}
    />

    <ImportCsvDialog
      object={object}
      onOpenChange={onImportingChange}
      open={isImporting}
    />

    <DeleteRecordsDialog
      objectLabel={
        pendingDeleteIds.length === 1
          ? object.labelSingular
          : object.labelPlural
      }
      objectName={object.namePlural}
      onDeleted={onDeleted}
      onOpenChange={(open) => {
        if (!open) onDeleteIdsChange([]);
      }}
      open={pendingDeleteIds.length > 0}
      recordIds={pendingDeleteIds}
    />
  </>
);
