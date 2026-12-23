import { ListChecksIcon, Trash2Icon, XIcon } from 'lucide-react';
import { Button } from '@/ui/input/button';

export type RecordSelectionBarProps = {
  selectedCount: number;
  onClear: () => void;
  onDelete: (() => void) | null;
  /**
   * The card list has no header row to put a select-all checkbox in, so it
   * hands the action here instead — where it costs nothing until something is
   * selected. The table passes null: its header already has one.
   */
  onSelectAll: (() => void) | null;
};

/**
 * Appears only when something is selected, so the toolbar above the table stays
 * about the list rather than about actions that are usually unavailable.
 */
export const RecordSelectionBar = ({
  selectedCount,
  onClear,
  onDelete,
  onSelectAll,
}: RecordSelectionBarProps) => {
  if (selectedCount === 0) return null;

  return (
    <div className="pointer-events-auto flex max-w-full flex-wrap items-center justify-center gap-1.5 rounded-lg border border-border bg-card px-2 py-1.5 shadow-lg">
      <span className="whitespace-nowrap px-1 text-label font-medium">
        {selectedCount} selected
      </span>
      <div className="h-4 w-px shrink-0 bg-border" />
      {onSelectAll !== null && (
        <Button onClick={onSelectAll} size="sm" variant="ghost">
          <ListChecksIcon className="size-4" />
          All
        </Button>
      )}
      {onDelete !== null && (
        <Button onClick={onDelete} size="sm" variant="ghost">
          <Trash2Icon className="size-4" />
          Delete
        </Button>
      )}
      <Button
        aria-label="Clear selection"
        onClick={onClear}
        size="icon"
        variant="ghost"
      >
        <XIcon className="size-4" />
      </Button>
    </div>
  );
};
