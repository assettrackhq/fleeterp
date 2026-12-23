import {
  CopyIcon,
  MoreHorizontalIcon,
  PanelRightIcon,
  SquareArrowOutUpRightIcon,
  Trash2Icon,
} from 'lucide-react';
import { toast } from 'sonner';
import { cn } from '@/lib/cn';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/ui/overlay/dropdownMenu';

export type RecordRowActionsProps = {
  recordId: string;
  /**
   * The trigger hides until its row is hovered, which is a gesture a touch
   * screen does not have — the card list passes `opacity-100` and a target big
   * enough for a thumb.
   */
  className?: string;
  onOpen: (recordId: string) => void;
  onPreview: (recordId: string) => void;
  onDelete: ((recordIds: string[]) => void) | null;
};

export const RecordRowActions = ({
  recordId,
  className,
  onOpen,
  onPreview,
  onDelete,
}: RecordRowActionsProps) => (
  <DropdownMenu>
    <DropdownMenuTrigger
      aria-label="Row actions"
      className={cn(
        'flex size-control items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground pointer-coarse:size-11',
        'opacity-0 focus-visible:opacity-100 group-hover/row:opacity-100',
        className,
      )}
      onClick={(event) => event.stopPropagation()}
    >
      <MoreHorizontalIcon className="size-4" />
    </DropdownMenuTrigger>
    <DropdownMenuContent
      align="end"
      onClick={(event) => event.stopPropagation()}
    >
      <DropdownMenuItem onClick={() => onOpen(recordId)}>
        <SquareArrowOutUpRightIcon className="size-4" />
        Open
      </DropdownMenuItem>
      <DropdownMenuItem onClick={() => onPreview(recordId)}>
        <PanelRightIcon className="size-4" />
        Preview
      </DropdownMenuItem>
      <DropdownMenuItem
        onClick={() => {
          void navigator.clipboard.writeText(recordId);
          toast.success('Record id copied');
        }}
      >
        <CopyIcon className="size-4" />
        Copy id
      </DropdownMenuItem>
      {onDelete !== null && (
        <>
          <DropdownMenuSeparator />
          <DropdownMenuItem
            className="text-status-danger"
            onClick={() => onDelete([recordId])}
          >
            <Trash2Icon className="size-4" />
            Delete
          </DropdownMenuItem>
        </>
      )}
    </DropdownMenuContent>
  </DropdownMenu>
);
