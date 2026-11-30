import type { ObjectMetadata } from '@fleeterp/contracts';
import { CommandGroup, CommandItem } from '@/ui/input/command';

type RecordOption = { id: string; label: string; hint: string | null };

/**
 * Matching records, grouped by the object they belong to.
 */
export const CommandRecordResults = ({
  groups,
  search,
  onSelect,
}: {
  groups: { object: ObjectMetadata; options: RecordOption[] }[];
  search: string;
  onSelect: (object: ObjectMetadata, recordId: string) => void;
}) => (
  <>
    {groups.map(({ object, options }) => (
      <CommandGroup heading={object.labelPlural} key={object.id}>
        {options.map((option) => (
          <CommandItem
            key={option.id}
            // The server already matched these against the search, so they must
            // survive cmdk's own filter, which is what keeps "Go to" and
            // "Actions" narrowing as you type.
            keywords={[search]}
            onSelect={() => onSelect(object, option.id)}
            value={`${object.id}:${option.id}`}
          >
            <span className="flex-1 truncate">{option.label}</span>
            {option.hint !== null && (
              <span className="shrink-0 font-mono text-xs text-muted-foreground">
                {option.hint}
              </span>
            )}
          </CommandItem>
        ))}
      </CommandGroup>
    ))}
  </>
);
