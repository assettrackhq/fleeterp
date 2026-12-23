import type { FileValue } from '@fleeterp/contracts';
import { CameraIcon, UploadIcon } from 'lucide-react';
import { useRef, useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/ui/input/button';
import { uploadFile } from '../uploadFile';

export type UploadButtonProps = {
  label: string;
  accept?: string;
  capture?: 'user' | 'environment';
  disabled?: boolean;
  id?: string;
  onUploaded: (file: FileValue) => void;
};

/** A camera hint still leaves the device file picker available. */
export const UploadButton = ({
  label,
  accept,
  capture,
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
        capture={capture}
        className="hidden"
        disabled={disabled}
        id={id}
        onChange={async (event) => {
          const file = event.target.files?.[0];
          // Clearing the input lets the same photo be picked again after an error.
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
        className="min-h-11"
        disabled={disabled || isUploading}
        onClick={() => inputRef.current?.click()}
        type="button"
        variant="outline"
      >
        {capture === undefined ? (
          <UploadIcon className="size-4" />
        ) : (
          <CameraIcon className="size-4" />
        )}
        {isUploading ? 'Uploading…' : label}
      </Button>
    </>
  );
};
