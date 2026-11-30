import type { FieldDisplayProps } from '../types';
import { asString } from '../utils/valueGuards';
import { EmptyFieldDisplay } from './EmptyFieldDisplay';

export const LongTextFieldDisplay = ({ value }: FieldDisplayProps) => {
  const text = asString(value);

  if (text === null) return <EmptyFieldDisplay />;

  return (
    <span className="line-clamp-2 whitespace-pre-wrap break-words">{text}</span>
  );
};
