import type { FieldMetadata } from '@fleeterp/contracts';
import { Columns3Icon } from 'lucide-react';
import { Button } from '@/ui/input/button';
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from '@/ui/overlay/dropdownMenu';

export type RecordColumnsMenuProps = {
  fields: FieldMetadata[];
  hiddenFieldNames: string[];
  onToggle: (fieldName: string) => void;
};

/**
 * Column visibility is URL state, not a store: a colleague opening the link
 * sees the same columns, which is the whole reason list state lives in the URL.
 */
export const RecordColumnsMenu = ({
  fields,
  hiddenFieldNames,
  onToggle,
}: RecordColumnsMenuProps) => (
  <DropdownMenu>
    <DropdownMenuTrigger asChild>
      <Button aria-label="Columns" size="sm" variant="outline">
        <Columns3Icon className="size-4" />
        <span className="hidden sm:inline">Columns</span>
      </Button>
    </DropdownMenuTrigger>
    <DropdownMenuContent align="start" className="max-h-80 overflow-y-auto">
      <DropdownMenuLabel>Visible columns</DropdownMenuLabel>
      {fields.map((field) => (
        <DropdownMenuCheckboxItem
          checked={!hiddenFieldNames.includes(field.name)}
          key={field.id}
          onCheckedChange={() => onToggle(field.name)}
        >
          {field.label}
        </DropdownMenuCheckboxItem>
      ))}
    </DropdownMenuContent>
  </DropdownMenu>
);
