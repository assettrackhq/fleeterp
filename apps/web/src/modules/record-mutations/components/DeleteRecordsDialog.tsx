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
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>
            Delete {recordIds.length} {inSentence(objectLabel)}?
          </DialogTitle>
          <DialogDescription>
            The {recordIds.length === 1 ? 'record stays' : 'records stay'} in
            the database and disappears from every list. Documents that already
            reference {recordIds.length === 1 ? 'it' : 'them'} keep working.
          </DialogDescription>
        </DialogHeader>

        <DialogFooter>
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
