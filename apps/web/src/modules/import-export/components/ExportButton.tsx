import type { ExportFormat } from '@fleeterp/contracts';
import { useMutation } from '@tanstack/react-query';
import { DownloadIcon } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/ui/input/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/ui/overlay/dropdownMenu';
import { usePermission } from '../../permissions/hooks/usePermission';
import { downloadFile } from '../utils/downloadFile';

export type ExportOptions = { format: ExportFormat; timeZone: string };

export type ExportButtonProps = {
  // Asks the server for the file: every row the screen's filter matches.
  onExport: (options: ExportOptions) => Promise<File>;
};

const FORMATS: { format: ExportFormat; label: string }[] = [
  { format: 'xlsx', label: 'Excel workbook (.xlsx)' },
  { format: 'csv', label: 'CSV' },
];

/**
 * Exports a list or a report — all of it, not the rows loaded so far, which
 * is what the legacy Excel export gives and what anyone asking for a file
 * means. Built on the server, where the rows are, and in the reader's time
 * zone, so a time in the file is the time on the screen.
 */
export const ExportButton = ({ onExport }: ExportButtonProps) => {
  const canExport = usePermission('record.export');
  const exporting = useMutation({
    mutationFn: (format: ExportFormat) =>
      onExport({
        format,
        timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      }),
    onSuccess: (file) => {
      downloadFile(file);
      toast.success(`Exported ${file.name}`);
    },
    onError: (error) => toast.error(error.message),
  });

  if (!canExport) return null;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          aria-label="Export"
          disabled={exporting.isPending}
          size="sm"
          variant="outline"
        >
          <DownloadIcon className="size-4" />
          <span className="hidden sm:inline">
            {exporting.isPending ? 'Exporting…' : 'Export'}
          </span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {FORMATS.map(({ format, label }) => (
          <DropdownMenuItem
            key={format}
            onSelect={() => exporting.mutate(format)}
          >
            {label}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
};
