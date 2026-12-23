import { importErrorSchema } from '@fleeterp/contracts';
import { serializeCsv } from '@fleeterp/shared';
import { and, eq } from 'drizzle-orm';
import { db } from '#/db/client';
import { importJob } from '#/db/schema/importJob';
import { scopeConditions } from '#/metadata/objectTable';
import { importJobDefinition } from './importJobDefinition';
import type { ImportJobRecord } from './importTypes';

export const failedRowsCsv = (job: ImportJobRecord): string => {
  const columns = Array.isArray(job.columns)
    ? job.columns.filter((value): value is string => typeof value === 'string')
    : [];
  const rows = Array.isArray(job.rows)
    ? job.rows
        .filter(Array.isArray)
        .map((row) =>
          row.filter((value): value is string => typeof value === 'string'),
        )
    : [];
  const errors = Array.isArray(job.results)
    ? job.results
        .map((value) => importErrorSchema.safeParse(value))
        .flatMap((result) => (result.success ? [result.data] : []))
    : [];
  const fileErrors = errors.filter((error) => error.row === 1);
  const byRow = new Map<number, string[]>();
  for (const error of errors) {
    const messages = byRow.get(error.row) ?? [];
    messages.push(`${error.column}: ${error.message}`);
    byRow.set(error.row, messages);
  }

  const output = rows.flatMap((cells, index) => {
    const messages = [
      ...fileErrors.map((error) => `${error.column}: ${error.message}`),
      ...(byRow.get(index + 2) ?? []),
    ];
    return messages.length === 0 ? [] : [[...cells, messages.join('; ')]];
  });

  return serializeCsv([[...columns, 'error'], ...output]);
};

export const downloadFailedRows = async (
  workspaceId: string,
  jobId: string,
) => {
  const [job] = await db
    .select()
    .from(importJob)
    .where(
      and(
        ...scopeConditions(importJobDefinition, workspaceId),
        eq(importJob.id, jobId),
      ),
    )
    .limit(1);
  if (job === undefined) return null;
  return {
    objectName: job.objectName,
    fileName: `${job.fileName.replace(/\.csv$/i, '')}-failed.csv`,
    content: failedRowsCsv(job),
  };
};
