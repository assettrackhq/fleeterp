import type { FieldMetadata, ViewSort } from '@fleeterp/contracts';
import {
  ArrowDownIcon,
  ArrowUpDownIcon,
  ArrowUpIcon,
  XIcon,
} from 'lucide-react';
import { Button } from '@/ui/input/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/ui/overlay/dropdownMenu';

export type RecordSortMenuProps = {
  fields: FieldMetadata[];
  sorts: ViewSort[];
  onChange: (sorts: ViewSort[]) => void;
};

/**
 * The header click cycles one column; this is for picking a field that is not
 * on screen, and for seeing what the list is currently sorted by.
 */
export const RecordSortMenu = ({
  fields,
  sorts,
  onChange,
}: RecordSortMenuProps) => {
  const current = sorts[0];
  const currentField = fields.find(
    (field) => field.name === current?.fieldName,
  );

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button aria-label="Sort" size="sm" variant="outline">
          <ArrowUpDownIcon className="size-4" />
          <span
            className={currentField === undefined ? 'hidden sm:inline' : ''}
          >
            {currentField === undefined ? 'Sort' : currentField.label}
          </span>
          {current?.direction === 'asc' && <ArrowUpIcon className="size-3" />}
          {current?.direction === 'desc' && (
            <ArrowDownIcon className="size-3" />
          )}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="max-h-80 overflow-y-auto">
        <DropdownMenuLabel>Sort by</DropdownMenuLabel>
        {fields.map((field) => (
          <DropdownMenuItem
            key={field.id}
            onClick={() =>
              onChange([
                {
                  fieldName: field.name,
                  direction:
                    current?.fieldName === field.name &&
                    current.direction === 'asc'
                      ? 'desc'
                      : 'asc',
                },
              ])
            }
          >
            <span className="flex-1 truncate">{field.label}</span>
            {current?.fieldName === field.name &&
              (current.direction === 'asc' ? (
                <ArrowUpIcon className="size-3" />
              ) : (
                <ArrowDownIcon className="size-3" />
              ))}
          </DropdownMenuItem>
        ))}
        {current !== undefined && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={() => onChange([])}>
              <XIcon className="size-4" />
              Clear sort
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
};
