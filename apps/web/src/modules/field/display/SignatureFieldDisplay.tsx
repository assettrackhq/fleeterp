import { fileUrl } from '@/modules/attachments/uploadFile';

import type { FieldDisplayProps } from '../types';
import { asFile } from '../utils/valueGuards';
import { EmptyFieldDisplay } from './EmptyFieldDisplay';

/**
 * A signature is legally part of a completed job form, so it renders as the
 * image itself rather than as a file chip — a reviewer must be able to see it
 * without opening anything.
 */
export const SignatureFieldDisplay = ({ field, value }: FieldDisplayProps) => {
  const file = asFile(value);

  if (file === null) return <EmptyFieldDisplay />;

  return (
    <img
      alt={field.label}
      className="h-8 w-auto max-w-40 rounded-sm border border-border bg-muted object-contain p-1"
      src={fileUrl(file.path)}
    />
  );
};
