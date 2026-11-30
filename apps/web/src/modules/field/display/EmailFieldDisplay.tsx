import type { FieldDisplayProps } from '../types';
import { asString } from '../utils/valueGuards';
import { EmptyFieldDisplay } from './EmptyFieldDisplay';

export const EmailFieldDisplay = ({ value }: FieldDisplayProps) => {
  const email = asString(value);

  if (email === null) return <EmptyFieldDisplay />;

  return (
    <a
      className="truncate text-primary hover:underline"
      href={`mailto:${email}`}
      onClick={(event) => event.stopPropagation()}
    >
      {email}
    </a>
  );
};
