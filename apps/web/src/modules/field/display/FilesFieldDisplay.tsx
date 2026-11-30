import { PaperclipIcon } from 'lucide-react';
import type { FieldDisplayProps } from '../types';
import { asFiles } from '../utils/valueGuards';
import { EmptyFieldDisplay } from './EmptyFieldDisplay';

export const FilesFieldDisplay = ({ value }: FieldDisplayProps) => {
  const files = asFiles(value);

  if (files.length === 0) return <EmptyFieldDisplay />;

  return (
    <span className="inline-flex items-center gap-1 text-muted-foreground">
      <PaperclipIcon className="size-3.5" />
      <span className="tabular-nums">{files.length}</span>
    </span>
  );
};
