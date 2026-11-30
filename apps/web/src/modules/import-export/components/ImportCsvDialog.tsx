import type { FieldMetadata, ObjectMetadata } from '@fleeterp/contracts';
import { UploadIcon } from 'lucide-react';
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
import { useCsvImport } from '../hooks/useCsvImport';
import { CsvColumnMapping } from './CsvColumnMapping';
import { CsvDropZone } from './CsvDropZone';

export type ImportCsvDialogProps = {
  object: ObjectMetadata;
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

const isWritable = (field: FieldMetadata): boolean =>
  !field.isSystem && !field.isReadOnly;

/** Column mapping over a pasted or chosen CSV, then one create per row. */
export const ImportCsvDialog = ({
  object,
  open,
  onOpenChange,
}: ImportCsvDialogProps) => {
  const fields = object.fields.filter(isWritable);
  const csv = useCsvImport(object, fields);

  const changeOpen = (next: boolean) => {
    if (!next) csv.reset();

    onOpenChange(next);
  };

  return (
    <Dialog onOpenChange={changeOpen} open={open}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Import {inSentence(object.labelPlural)}</DialogTitle>
          <DialogDescription>
            Choose a CSV file, check the column mapping, then import.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <CsvDropZone fileName={csv.fileName} onFile={csv.accept} />

          {csv.header.length > 0 && (
            <CsvColumnMapping
              dataRows={csv.dataRows}
              fields={fields}
              header={csv.header}
              mapping={csv.mapping}
              onChange={csv.setColumnField}
            />
          )}

          {csv.importedCount !== null && (
            <p className="text-sm text-muted-foreground">
              Imported {csv.importedCount} of {csv.dataRows.length} rows.
            </p>
          )}
        </div>

        <DialogFooter>
          <Button
            onClick={() => changeOpen(false)}
            type="button"
            variant="ghost"
          >
            Close
          </Button>
          <Button
            disabled={csv.dataRows.length === 0 || csv.isPending}
            onClick={() => void csv.run()}
            type="button"
          >
            <UploadIcon className="size-4" />
            Import {csv.dataRows.length > 0 ? csv.dataRows.length : ''} rows
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
