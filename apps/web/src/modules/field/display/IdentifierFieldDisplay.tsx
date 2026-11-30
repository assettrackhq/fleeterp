import type { FieldDisplayProps } from '../types';
import { asString } from '../utils/valueGuards';
import { EmptyFieldDisplay } from './EmptyFieldDisplay';

/**
 * IMEI, MSISDN, UUID and record numbers. Monospace because these are compared
 * character by character far more often than they are read as words.
 */
export const IdentifierFieldDisplay = ({ value }: FieldDisplayProps) => {
  const text = asString(value);

  if (text === null) return <EmptyFieldDisplay />;

  return <span className="truncate font-mono text-xs">{text}</span>;
};
