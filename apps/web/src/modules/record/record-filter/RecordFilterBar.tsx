import {
  FILTER_OPERATORS_BY_FIELD_TYPE,
  type FieldMetadata,
  type FilterOperator,
  type ObjectMetadata,
  type ViewFilter,
} from '@fleeterp/contracts';
import { PlusIcon } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/ui/input/button';
import {
  Command,
  CommandEmpty,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/ui/input/command';
import { Popover, PopoverContent, PopoverTrigger } from '@/ui/overlay/popover';
import { FilterChip } from './components/FilterChip';

export type RecordFilterBarProps = {
  object: ObjectMetadata;
  filters: ViewFilter[];
  onChange: (filters: ViewFilter[]) => void;
};

// The operator list comes from contracts — the same file the SQL builder reads.
// Offering an operator the API would reject is therefore not possible.
const defaultOperatorFor = (field: FieldMetadata): FilterOperator => {
  const [first] = FILTER_OPERATORS_BY_FIELD_TYPE[field.type];

  return first;
};

export const RecordFilterBar = ({
  object,
  filters,
  onChange,
}: RecordFilterBarProps) => {
  const [isAdding, setIsAdding] = useState(false);
  const [addedFilterId, setAddedFilterId] = useState<string | null>(null);

  const filterableFields = object.fields.filter(
    (field) => !field.isSystem || field.name === 'recordNumber',
  );

  return (
    <div className="flex flex-wrap items-center gap-1">
      {filters.map((filter, index) => {
        const field = object.fields.find(
          (candidate) => candidate.name === filter.fieldName,
        );

        if (field === undefined) return null;

        return (
          <FilterChip
            defaultOpen={filter.id === addedFilterId}
            field={field}
            filter={filter}
            key={filter.id}
            onChange={(next) =>
              onChange(filters.map((item, at) => (at === index ? next : item)))
            }
            onRemove={() => onChange(filters.filter((_, at) => at !== index))}
          />
        );
      })}

      <Popover onOpenChange={setIsAdding} open={isAdding}>
        <PopoverTrigger asChild>
          <Button size="sm" variant="outline">
            <PlusIcon />
            Filter
          </Button>
        </PopoverTrigger>
        <PopoverContent className="p-0">
          <Command>
            <CommandInput placeholder="Filter by…" />
            <CommandList>
              <CommandEmpty>No fields</CommandEmpty>
              {filterableFields.map((field) => (
                <CommandItem
                  key={field.id}
                  onSelect={() => {
                    const id = crypto.randomUUID();

                    onChange([
                      ...filters,
                      {
                        id,
                        fieldName: field.name,
                        operator: defaultOperatorFor(field),
                        value: null,
                      },
                    ]);
                    setAddedFilterId(id);
                    setIsAdding(false);
                  }}
                  value={field.label}
                >
                  {field.label}
                </CommandItem>
              ))}
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>
    </div>
  );
};
