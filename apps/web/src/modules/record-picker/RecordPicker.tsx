import type { PickerOption } from '@fleeterp/contracts';
import { useQuery } from '@tanstack/react-query';
import { CheckIcon } from 'lucide-react';
import { useState } from 'react';
import { orpc } from '@/lib/orpc';
import { Skeleton } from '@/ui/data-display/skeleton';
import {
  Command,
  CommandEmpty,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/ui/input/command';

export type RecordPickerProps = {
  objectName: string;
  selectedIds: string[];
  onSelect: (option: PickerOption) => void;
  placeholder?: string;
  // Narrows the result to one parent's rows. Null offers everything, which is
  // also what an unscoped relation sends.
  scope?: { fieldName: string; value: string } | null;
};

/**
 * Search runs on the server. `shouldFilter={false}` on the cmdk root is the
 * whole reason this works against about 20,000 assets: cmdk's own fuzzy filter would
 * only ever see the 20 rows already fetched.
 */
export const RecordPicker = ({
  objectName,
  selectedIds,
  onSelect,
  placeholder = 'Search…',
  scope = null,
}: RecordPickerProps) => {
  const [search, setSearch] = useState('');

  const { data, isPending } = useQuery(
    orpc.records.picker.queryOptions({
      input: {
        objectName,
        search: search === '' ? undefined : search,
        selectedIds,
        scope,
      },
    }),
  );

  return (
    <Command shouldFilter={false}>
      <CommandInput
        className="h-control min-h-6 text-body"
        onValueChange={setSearch}
        placeholder={placeholder}
        value={search}
      />
      <CommandList className="max-h-72 p-0">
        {isPending ? (
          <div className="space-y-1 p-2">
            <Skeleton className="h-8 w-full" />
            <Skeleton className="h-8 w-full" />
            <Skeleton className="h-8 w-2/3" />
          </div>
        ) : (
          <>
            <CommandEmpty className="px-3">No matches</CommandEmpty>
            {data?.options.map((option) => (
              <CommandItem
                key={option.id}
                onSelect={() => onSelect(option)}
                value={option.id}
              >
                <span className="flex-1 truncate text-body">
                  {option.label}
                </span>
                {option.hint !== null && (
                  <span className="shrink-0 font-mono text-caption text-muted-foreground">
                    {option.hint}
                  </span>
                )}
                {selectedIds.includes(option.id) && (
                  <CheckIcon className="size-4 shrink-0" />
                )}
              </CommandItem>
            ))}
            {data?.hasMore === true && (
              <p className="px-3 py-2 text-label text-muted-foreground">
                More results — keep typing to narrow
              </p>
            )}
          </>
        )}
      </CommandList>
    </Command>
  );
};
