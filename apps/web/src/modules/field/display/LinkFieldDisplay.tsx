import { ExternalLinkIcon } from 'lucide-react';
import type { FieldDisplayProps } from '../types';
import { asString } from '../utils/valueGuards';
import { EmptyFieldDisplay } from './EmptyFieldDisplay';

export const LinkFieldDisplay = ({ value }: FieldDisplayProps) => {
  const url = asString(value);

  if (url === null) return <EmptyFieldDisplay />;

  return (
    <a
      className="inline-flex items-center gap-1 truncate text-primary hover:underline"
      href={url}
      onClick={(event) => event.stopPropagation()}
      rel="noreferrer noopener"
      target="_blank"
    >
      <span className="truncate">{url.replace(/^https?:\/\//, '')}</span>
      <ExternalLinkIcon className="size-3 shrink-0" />
    </a>
  );
};
