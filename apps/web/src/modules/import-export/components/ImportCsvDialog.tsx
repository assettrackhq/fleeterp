import type { FieldMetadata, ObjectMetadata } from '@fleeterp/contracts';
import { DownloadIcon, UploadIcon } from 'lucide-react';
import { inSentence } from '@/modules/object-metadata/utils/inSentence';
import { Button } from '@/ui/input/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/ui/input/select';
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
import { ImportJobSummary } from './ImportJobSummary';

export type ImportCsvDialogProps = {
  object: ObjectMetadata;
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

const isWritable = (field: FieldMetadata): boolean =>
  !field.isSystem && !field.isReadOnly;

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
            {csv.isServerImport
              ? 'The server validates the whole file before saving valid rows. You can close this dialog and reopen it to see the saved result.'
              : 'Choose a CSV file, check the column mapping, then import.'}
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <CsvDropZone fileName={csv.fileName} onFile={csv.accept} />
            {csv.isServerImport && (
              <Button
                disabled={csv.isDownloading}
                onClick={csv.downloadTemplate}
                size="sm"
                type="button"
                variant="outline"
              >
                <DownloadIcon className="size-4" /> Template
              </Button>
            )}
          </div>
          {csv.isServerImport && (
            <div className="flex items-center justify-between gap-4 text-sm">
              <label htmlFor="csv-duplicate-mode">
                When a duplicate key already exists
              </label>
              <Select
                onValueChange={(value) =>
                  csv.setDuplicateMode(value === 'update' ? 'update' : 'skip')
                }
                value={csv.duplicateMode}
              >
                <SelectTrigger className="w-48" id="csv-duplicate-mode">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="skip">Skip existing records</SelectItem>
                  <SelectItem value="update">
                    Update existing records
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>
          )}
          {csv.header.length > 0 && !csv.isServerImport && (
            <CsvColumnMapping
              dataRows={csv.dataRows}
              fields={fields}
              header={csv.header}
              mapping={csv.mapping}
              onChange={csv.setColumnField}
            />
          )}
          {csv.header.length > 0 &&
            csv.isServerImport &&
            csv.job === undefined && (
              <p className="text-sm text-muted-foreground">
                {csv.dataRows.length} rows ready to validate and import.
              </p>
            )}
          {csv.job && (
            <ImportJobSummary
              isDownloading={csv.isDownloading}
              job={csv.job}
              onDownload={() => csv.downloadFailedRows(csv.job?.id ?? '')}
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
            {csv.isPending
              ? 'Importing…'
              : `Import ${csv.dataRows.length > 0 ? csv.dataRows.length : ''} rows`}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
