import type { FileValue } from '@fleeterp/contracts';
import { UploadIcon } from 'lucide-react';
import { useRef, useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/ui/input/button';
import { uploadFile } from '../uploadFile';

export type UploadButtonProps = {
  label: string;
  accept?: string;
  disabled?: boolean;
  id?: string;
  onUploaded: (file: FileValue) => void;
};

/**
 * One file at a time, through a hidden input — the plain control, because a
 * drag-and-drop zone that cannot also be clicked is the accessibility bug this
 * avoids.
 */
export const UploadButton = ({
  label,
  accept,
  disabled = false,
  id,
  onUploaded,
}: UploadButtonProps) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const [isUploading, setIsUploading] = useState(false);

  return (
    <>
      <input
        accept={accept}
        className="hidden"
        disabled={disabled}
        id={id}
        onChange={async (event) => {
          const file = event.target.files?.[0];

          // Clearing the input is what lets the same file be picked twice.
          event.target.value = '';

          if (file === undefined) return;

          setIsUploading(true);

          try {
            onUploaded(await uploadFile(file));
          } catch (error) {
            toast.error((error as Error).message);
          } finally {
            setIsUploading(false);
          }
        }}
        ref={inputRef}
        type="file"
      />
      <Button
        disabled={disabled || isUploading}
        onClick={() => inputRef.current?.click()}
        size="sm"
        type="button"
        variant="outline"
      >
        <UploadIcon className="size-4" />
        {isUploading ? 'Uploading…' : label}
      </Button>
    </>
  );
};
