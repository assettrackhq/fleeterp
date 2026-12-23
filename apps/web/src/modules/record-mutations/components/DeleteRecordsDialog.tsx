import { inSentence } from '@/modules/object-metadata/utils/inSentence';
import { Button } from '@/ui/input/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/ui/overlay/dialog';
import { useDeleteRecords } from '../hooks/useDeleteRecords';

export type DeleteRecordsDialogProps = {
  objectName: string;
  objectLabel: string;
  recordIds: string[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onDeleted: () => void;
};

export const DeleteRecordsDialog = ({
  objectName,
  objectLabel,
  recordIds,
  open,
  onOpenChange,
  onDeleted,
}: DeleteRecordsDialogProps) => {
  const deleteRecords = useDeleteRecords();

  const confirm = async () => {
    await deleteRecords.mutateAsync({ objectName, recordIds });

    onOpenChange(false);
    onDeleted();
  };

  return (
    <Dialog onOpenChange={onOpenChange} open={open}>
      <DialogContent className="flex max-w-md flex-col gap-0 overflow-hidden p-0">
        <DialogHeader className="shrink-0 border-b border-border px-4 py-3 pr-14">
          <DialogTitle>
            Delete {recordIds.length} {inSentence(objectLabel)}?
          </DialogTitle>
        </DialogHeader>

        <DialogDescription className="px-4 py-4">
          The {recordIds.length === 1 ? 'record stays' : 'records stay'} in the
          database and disappears from every list. Documents that already
          reference {recordIds.length === 1 ? 'it' : 'them'} keep working.
        </DialogDescription>

        <DialogFooter className="shrink-0 border-t border-border px-4 py-3">
          <Button
            onClick={() => onOpenChange(false)}
            type="button"
            variant="ghost"
          >
            Cancel
          </Button>
          <Button
            disabled={deleteRecords.isPending}
            onClick={() => void confirm()}
            type="button"
            variant="destructive"
          >
            {deleteRecords.isPending ? 'Deleting…' : 'Delete'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
