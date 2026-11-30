import { KanbanIcon, TableIcon } from 'lucide-react';
import { cn } from '@/lib/cn';
import type { RecordLayout } from '../recordIndexSearchSchema';

export type RecordLayoutSwitchProps = {
  layout: RecordLayout;
  onChange: (layout: RecordLayout) => void;
};

const OPTIONS = [
  { value: 'table', label: 'Table', Icon: TableIcon },
  { value: 'board', label: 'Board', Icon: KanbanIcon },
] as const satisfies readonly {
  value: RecordLayout;
  label: string;
  Icon: typeof TableIcon;
}[];

export const RecordLayoutSwitch = ({
  layout,
  onChange,
}: RecordLayoutSwitchProps) => (
  <div className="flex items-center rounded-md border border-border p-0.5">
    {OPTIONS.map(({ value, label, Icon }) => (
      <button
        aria-label={label}
        className={cn(
          'flex items-center gap-1 rounded px-2 py-1 text-xs',
          layout === value
            ? 'bg-accent text-accent-foreground'
            : 'text-muted-foreground hover:text-foreground',
        )}
        key={value}
        onClick={() => onChange(value)}
        type="button"
      >
        <Icon className="size-3.5" />
        <span className="hidden sm:inline">{label}</span>
      </button>
    ))}
  </div>
);
