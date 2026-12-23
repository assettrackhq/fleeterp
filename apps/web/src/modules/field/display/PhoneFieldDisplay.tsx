import type { FieldDisplayProps } from '../types';
import { asString } from '../utils/valueGuards';
import { EmptyFieldDisplay } from './EmptyFieldDisplay';

export const PhoneFieldDisplay = ({ value }: FieldDisplayProps) => {
  const phone = asString(value);

  if (phone === null) return <EmptyFieldDisplay />;

  return (
    <a
      className="truncate font-mono text-xs text-accent hover:underline"
      href={`tel:${phone}`}
      onClick={(event) => event.stopPropagation()}
    >
      {phone}
    </a>
  );
};
