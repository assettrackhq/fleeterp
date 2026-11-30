import type { FieldDisplayProps } from '../types';
import { formatMonth } from '../utils/format';
import { asString } from '../utils/valueGuards';
import { EmptyFieldDisplay } from './EmptyFieldDisplay';

export const MonthFieldDisplay = ({ value }: FieldDisplayProps) => {
  const month = asString(value);

  if (month === null) return <EmptyFieldDisplay />;

  return (
    <time className="tabular-nums" dateTime={month}>
      {formatMonth(month)}
    </time>
  );
};
