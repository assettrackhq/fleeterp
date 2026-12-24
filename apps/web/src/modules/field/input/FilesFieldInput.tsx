import { PaperclipIcon, XIcon } from 'lucide-react';
import { UploadButton } from '@/modules/attachments/components/UploadButton';
import { fileUrl } from '@/modules/attachments/uploadFile';
import { Button } from '@/ui/input/button';
import type { FieldInputProps } from '../types';
import { formatFileSize } from '../utils/format';
import { asFiles } from '../utils/valueGuards';
import { fileUploadCapabilities } from './fileUploadCapabilities';

/**
 * Attach, open, detach.
 *
 * Removing a file from the list detaches it from the record; the bytes stay,
 * because a job form's photo is evidence of what was installed and retention is
 * not ours to decide.
 */
export const FilesFieldInput = ({
  value,
  onChange,
  onCommit,
  isReadOnly,
  field,
}: FieldInputProps) => {
  const files = asFiles(value);
  const upload = fileUploadCapabilities(field.name);

  return (
    <div className="space-y-2">
      {files.map((file) => (
        <div
          className="flex min-h-row flex-wrap items-center gap-2 rounded-md border border-border bg-background px-3 py-2 text-body sm:flex-nowrap"
          key={file.id}
        >
          <PaperclipIcon className="size-3.5 shrink-0 text-muted-foreground" />
          <a
            className="min-w-0 flex-1 basis-40 truncate hover:underline"
            href={fileUrl(file.path)}
            rel="noreferrer"
            target="_blank"
          >
            {file.name}
          </a>
          <span className="shrink-0 text-caption text-muted-foreground">
            {formatFileSize(file.sizeBytes)}
          </span>
          {!isReadOnly && (
            <Button
              aria-label={`Remove ${file.name}`}
              onClick={() => {
                const remaining = files.filter((item) => item.id !== file.id);

                onChange(remaining);
                onCommit(remaining);
              }}
              size="icon-sm"
              variant="ghost"
            >
              <XIcon />
            </Button>
          )}
        </div>
      ))}
      {files.length === 0 && (
        <p className="text-label text-muted-foreground">No files</p>
      )}

      {!isReadOnly && (
        <UploadButton
          {...upload}
          label={upload.capture === undefined ? 'Attach file' : 'Capture photo'}
          onUploaded={(uploaded) => {
            const next = [...files, uploaded];

            onChange(next);
            onCommit(next);
          }}
        />
      )}
    </div>
  );
};
