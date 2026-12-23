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
      <div className="space-y-2">
        <p className="text-sm text-muted-foreground">Not signed</p>
        {!isReadOnly && (
          <UploadButton
            accept="image/*"
            capture="user"
            label="Capture signature"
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
    <div className="space-y-2">
      <img
        alt={field.label}
        className="h-20 w-auto rounded-md border border-border bg-background object-contain p-1"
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
