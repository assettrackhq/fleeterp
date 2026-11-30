import { ToneBadge } from '@/ui/data-display/toneBadge';
import type { FieldDisplayProps } from '../types';
import { asString } from '../utils/valueGuards';
import { EmptyFieldDisplay } from './EmptyFieldDisplay';

export const SelectFieldDisplay = ({ field, value }: FieldDisplayProps) => {
  const selected = asString(value);
  const option = field.options?.find((item) => item.value === selected);

  if (option === undefined) return <EmptyFieldDisplay />;

  return <ToneBadge tone={option.tone}>{option.label}</ToneBadge>;
};
