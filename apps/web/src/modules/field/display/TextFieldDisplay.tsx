import type { FieldDisplayProps } from '../types';
import { asString } from '../utils/valueGuards';
import { EmptyFieldDisplay } from './EmptyFieldDisplay';

export const TextFieldDisplay = ({ value }: FieldDisplayProps) => {
  const text = asString(value);

  if (text === null) return <EmptyFieldDisplay />;

  return <span className="truncate">{text}</span>;
};
