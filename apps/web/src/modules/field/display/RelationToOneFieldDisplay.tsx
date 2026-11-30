import { Badge } from '@/ui/data-display/badge';
import type { FieldDisplayProps } from '../types';
import { asRelationChip } from '../utils/valueGuards';
import { EmptyFieldDisplay } from './EmptyFieldDisplay';

export const RelationToOneFieldDisplay = ({ value }: FieldDisplayProps) => {
  const chip = asRelationChip(value);

  if (chip === null) return <EmptyFieldDisplay />;

  return (
    <Badge className="max-w-full truncate" variant="outline">
      {chip.label}
    </Badge>
  );
};
