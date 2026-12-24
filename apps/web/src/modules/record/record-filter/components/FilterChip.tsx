import {
  type FieldMetadata,
  VALUELESS_OPERATORS,
  type ViewFilter,
} from '@fleeterp/contracts';
import { useQuery } from '@tanstack/react-query';
import { XIcon } from 'lucide-react';
import { useEffect, useState } from 'react';
import { orpc } from '@/lib/orpc';
import { Badge } from '@/ui/data-display/badge';
import { Popover, PopoverContent, PopoverTrigger } from '@/ui/overlay/popover';
import { OPERATOR_LABEL } from '../constants/operatorLabels';
import { FilterValueInput } from '../FilterValueInput';
import { filterValueLabel } from '../utils/filterValueLabel';

export type FilterChipProps = {
  field: FieldMetadata;
  filter: ViewFilter;
  // A chip that was just added opens on its own: picking a field and then
  // having to click the result to say what you meant is a step nobody wants.
  defaultOpen?: boolean;
  onChange: (filter: ViewFilter) => void;
  onRemove: () => void;
};

const toIds = (value: unknown): string[] =>
  (Array.isArray(value) ? value : [value]).filter(
    (item): item is string => typeof item === 'string',
  );

export const FilterChip = ({
  field,
  filter,
  defaultOpen = false,
  onChange,
  onRemove,
}: FilterChipProps) => {
  // Relation filters store ids. The picker already resolves chosen ids to
  // labels for the relation input, so the chip asks it the same question
  // rather than showing a UUID to a dispatcher.
  const [isOpen, setIsOpen] = useState(false);

  // The chip is created by a click inside another popover, and that popover's
  // dismissal would close this one in the same tick. Opening on the next one is
  // what makes "pick a field, say what you mean" a single gesture.
  useEffect(() => {
    if (!defaultOpen) return;

    const timer = setTimeout(() => setIsOpen(true), 0);

    return () => clearTimeout(timer);
  }, [defaultOpen]);

  const targetObjectName = field.relation?.targetObjectName ?? null;
  const ids = targetObjectName === null ? [] : toIds(filter.value);

  const { data } = useQuery({
    ...orpc.records.picker.queryOptions({
      input: { objectName: targetObjectName ?? '', selectedIds: ids, limit: 1 },
    }),
    enabled: targetObjectName !== null && ids.length > 0,
  });

  const labelsById = new Map(
    (data?.options ?? []).map((option) => [option.id, option.label]),
  );

  const hasValue = !VALUELESS_OPERATORS.some(
    (operator) => operator === filter.operator,
  );

  return (
    <Popover onOpenChange={setIsOpen} open={isOpen}>
      <PopoverTrigger asChild>
        <Badge className="cursor-pointer gap-1" variant="outline">
          <span className="font-medium">{field.label}</span>
          <span className="text-muted-foreground">
            {OPERATOR_LABEL[filter.operator]}
          </span>
          {hasValue && (
            <span className="max-w-48 truncate">
              {filter.operator === 'inNextDays'
                ? `${String(filter.value)} days`
                : filterValueLabel(
                    field,
                    filter.value,
                    labelsById,
                    filter.operator === 'between' ? ' – ' : ', ',
                  )}
            </span>
          )}
          <button
            aria-label={`Remove ${field.label} filter`}
            onClick={(event) => {
              event.stopPropagation();
              onRemove();
            }}
            type="button"
          >
            <XIcon className="size-3" />
          </button>
        </Badge>
      </PopoverTrigger>
      <PopoverContent>
        <FilterValueInput field={field} filter={filter} onChange={onChange} />
      </PopoverContent>
    </Popover>
  );
};
