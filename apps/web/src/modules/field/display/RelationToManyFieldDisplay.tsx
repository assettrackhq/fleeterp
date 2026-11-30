import { Badge } from '@/ui/data-display/badge';
import type { FieldDisplayProps } from '../types';
import { EmptyFieldDisplay } from './EmptyFieldDisplay';

type RelationChip = { id: string; label: string };

const asChips = (value: unknown): RelationChip[] =>
  Array.isArray(value)
    ? value.filter(
        (item): item is RelationChip =>
          typeof item === 'object' &&
          item !== null &&
          typeof item.id === 'string' &&
          typeof item.label === 'string',
      )
    : [];

export const RelationToManyFieldDisplay = ({ value }: FieldDisplayProps) => {
  const chips = asChips(value);

  if (chips.length === 0) return <EmptyFieldDisplay />;

  const [first, ...rest] = chips;

  return (
    <span className="flex items-center gap-1 overflow-hidden">
      <Badge className="truncate" variant="outline">
        {first?.label}
      </Badge>
      {rest.length > 0 && <Badge variant="muted">{`+${rest.length}`}</Badge>}
    </span>
  );
};
