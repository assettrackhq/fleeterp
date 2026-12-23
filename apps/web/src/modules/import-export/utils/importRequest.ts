import type { ImportJob } from '@fleeterp/contracts';
import { importObjectNameSchema } from '@fleeterp/contracts';

export const supportedImportObject = (name: string) => {
  const parsed = importObjectNameSchema.safeParse(name);
  return parsed.success ? parsed.data : null;
};

// Query invalidation may briefly supply the previous completed job.
export const selectImportJob = (
  latest: ImportJob | null | undefined,
  submitted: ImportJob | undefined,
): ImportJob | undefined => submitted ?? latest ?? undefined;
