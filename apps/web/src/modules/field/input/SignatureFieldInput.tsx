import { UploadButton } from '@/modules/attachments/components/UploadButton';
import { fileUrl } from '@/modules/attachments/uploadFile';
import { Button } from '@/ui/input/button';
import type { FieldInputProps } from '../types';
import { asFile } from '../utils/valueGuards';

/**
 * A signature is an image, and it arrives as one — uploaded from the device
 * that captured it.
 *
 * note: capture in the browser (draw on a canvas, upload the PNG) is the next
 * step and a component of its own. Whether the legacy system stores a data URL
 * or a file is unspecified; either way it ends up here as a `FileValue`.
 */
export const SignatureFieldInput = ({
  field,
  value,
  onChange,
  onCommit,
  isReadOnly,
}: FieldInputProps) => {
  const file = asFile(value);

  if (file === null) {
    return (
      <div className="space-y-3">
        <p className="text-label text-muted-foreground">Not signed</p>
        {!isReadOnly && (
          <UploadButton
            accept="image/*"
            label="Upload signature"
            onUploaded={(uploaded) => {
              onChange(uploaded);
              onCommit(uploaded);
            }}
          />
        )}
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <img
        alt={field.label}
        className="max-h-24 max-w-full rounded-md border border-border bg-muted object-contain object-left p-2"
        src={fileUrl(file.path)}
      />
      {!isReadOnly && (
        <Button
          onClick={() => {
            onChange(null);
            onCommit(null);
          }}
          size="sm"
          variant="outline"
        >
          Clear signature
        </Button>
      )}
    </div>
  );
};
