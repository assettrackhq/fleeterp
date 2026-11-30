import { CheckIcon, XIcon } from 'lucide-react';
import type { FieldDisplayProps } from '../types';
import { asBoolean } from '../utils/valueGuards';
import { EmptyFieldDisplay } from './EmptyFieldDisplay';

export const BooleanFieldDisplay = ({ value }: FieldDisplayProps) => {
  const flag = asBoolean(value);

  if (flag === null) return <EmptyFieldDisplay />;

  return flag ? (
    <CheckIcon aria-label="Yes" className="size-4 text-tone-active" />
  ) : (
    <XIcon aria-label="No" className="size-4 text-muted-foreground" />
  );
};
