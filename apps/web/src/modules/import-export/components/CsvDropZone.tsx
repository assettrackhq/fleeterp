import { FileSpreadsheetIcon, UploadIcon } from 'lucide-react';
import { useState } from 'react';
import { cn } from '@/lib/cn';

/**
 * Drop a file or click to choose one. The drag state is local because nothing
 * outside this box reacts to a file hovering over it.
 */
export const CsvDropZone = ({
  fileName,
  onFile,
}: {
  fileName: string | null;
  onFile: (file: File | undefined) => void;
}) => {
  const [isDraggingOver, setIsDraggingOver] = useState(false);

  return (
    <label
      className={cn(
        'flex cursor-pointer flex-col items-center gap-1.5 rounded-lg border border-dashed px-4 py-8 text-center transition-colors',
        isDraggingOver
          ? 'border-primary bg-primary/5'
          : 'border-border hover:border-primary/50 hover:bg-muted/40',
      )}
      htmlFor="csv-file"
      onDragLeave={() => setIsDraggingOver(false)}
      onDragOver={(event) => {
        event.preventDefault();
        setIsDraggingOver(true);
      }}
      onDrop={(event) => {
        event.preventDefault();
        setIsDraggingOver(false);
        onFile(event.dataTransfer.files[0]);
      }}
    >
      {fileName === null ? (
        <UploadIcon className="size-5 text-muted-foreground" />
      ) : (
        <FileSpreadsheetIcon className="size-5 text-primary" />
      )}
      <span className="text-sm font-medium">
        {fileName ?? 'Drop a CSV file here, or click to choose one'}
      </span>
      <span className="text-xs text-muted-foreground">
        The first row is read as the column header
      </span>
      <input
        accept=".csv,text/csv"
        className="sr-only"
        id="csv-file"
        onChange={(event) => onFile(event.target.files?.[0])}
        type="file"
      />
    </label>
  );
};
