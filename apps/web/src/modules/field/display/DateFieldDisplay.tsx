import type { FieldDisplayProps } from '../types';
import { formatDate, formatDateTime } from '../utils/format';
import { asString } from '../utils/valueGuards';
import { EmptyFieldDisplay } from './EmptyFieldDisplay';

export const DateFieldDisplay = ({ field, value }: FieldDisplayProps) => {
  const iso = asString(value);

  if (iso === null) return <EmptyFieldDisplay />;

  const formatted =
    field.type === 'DATE_TIME' ? formatDateTime(iso) : formatDate(iso);

  return (
    <time className="tabular-nums" dateTime={iso}>
      {formatted}
    </time>
  );
};
