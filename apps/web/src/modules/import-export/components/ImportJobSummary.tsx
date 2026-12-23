import type { ImportJob } from '@fleeterp/contracts';
import { DownloadIcon } from 'lucide-react';
import { Button } from '@/ui/input/button';

const MAX_VISIBLE_ERRORS = 50;

export type ImportJobSummaryProps = {
  job: ImportJob;
  isDownloading: boolean;
  onDownload: () => void;
};

export const ImportJobSummary = ({
  job,
  isDownloading,
  onDownload,
}: ImportJobSummaryProps) => (
  <div className="space-y-3 rounded-lg border border-border p-3">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <p className="text-sm font-medium">
        {job.status === 'running'
          ? 'Import running'
          : `${job.createdCount} created · ${job.updatedCount} updated · ${job.skippedCount} skipped · ${job.failedCount} failed`}
      </p>
      {job.errors.length > 0 && (
        <Button
          disabled={isDownloading}
          onClick={onDownload}
          size="sm"
          type="button"
          variant="outline"
        >
          <DownloadIcon className="size-4" />
          {isDownloading ? 'Downloading…' : 'Download failed rows'}
        </Button>
      )}
    </div>
    {job.errors.length > 0 && (
      <div className="max-h-48 space-y-1 overflow-y-auto text-xs text-muted-foreground">
        {job.errors.slice(0, MAX_VISIBLE_ERRORS).map((error) => (
          <p key={`${error.row}-${error.column}-${error.message}`}>
            Row {error.row}, column {error.column}: {error.message}
          </p>
        ))}
        {job.errors.length > MAX_VISIBLE_ERRORS && (
          <p>
            {job.errors.length - MAX_VISIBLE_ERRORS} more errors are in the
            download.
          </p>
        )}
      </div>
    )}
  </div>
);
