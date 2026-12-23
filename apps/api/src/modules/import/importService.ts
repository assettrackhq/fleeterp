import type {
  ImportError,
  ImportJob,
  ImportRunInput,
} from '@fleeterp/contracts';
import {
  importErrorSchema,
  importObjectNameSchema,
  importRunInputSchema,
} from '@fleeterp/contracts';
import { parseCsv } from '@fleeterp/shared';
import { and, desc, eq } from 'drizzle-orm';
import { db } from '#/db/client';
import { importJob } from '#/db/schema/importJob';
import { getObject } from '#/metadata/metadataService';
import { scopeConditions } from '#/metadata/objectTable';
import type { WriteContext } from '#/metadata/recordRules';
import { importJobDefinition } from './importJobDefinition';
import type { ImportJobRecord } from './importTypes';
import { validateImport } from './importValidation';
import { writeImportRows } from './importWriter';

const wireJob = (job: ImportJobRecord): ImportJob => ({
  id: job.id,
  objectName: job.objectName,
  fileName: job.fileName,
  status: job.status,
  duplicateMode: job.duplicateMode,
  totalRows: job.totalRows,
  createdCount: job.createdCount,
  updatedCount: job.updatedCount,
  skippedCount: job.skippedCount,
  failedCount: job.failedCount,
  errors: Array.isArray(job.results)
    ? job.results.flatMap((value) => {
        const result = importErrorSchema.safeParse(value);
        return result.success ? [result.data] : [];
      })
    : [],
  startedAt: job.startedAt.toISOString(),
  completedAt: job.completedAt?.toISOString() ?? null,
});

const failedRows = (
  totalRows: number,
  hasFileErrors: boolean,
  errors: ImportError[],
): number =>
  hasFileErrors ? totalRows : new Set(errors.map((error) => error.row)).size;

export const runImport = async (
  context: WriteContext,
  input: ImportRunInput,
): Promise<ImportJob> => {
  const parsedInput = importRunInputSchema.parse(input);
  const [header = [], ...rows] = parseCsv(parsedInput.csv);
  const [created] = await db
    .insert(importJob)
    .values({
      workspaceId: context.workspaceId,
      objectName: parsedInput.objectName,
      fileName: parsedInput.fileName,
      duplicateMode: parsedInput.duplicateMode,
      columns: header,
      rows,
      totalRows: rows.length,
      createdBy: context.userId,
      updatedBy: context.userId,
    })
    .returning();
  if (created === undefined) throw new Error('Import job was not created');

  try {
    const [object, validation] = await Promise.all([
      getObject(context.workspaceId, parsedInput.objectName),
      validateImport(
        context.workspaceId,
        parsedInput.objectName,
        header,
        rows,
        parsedInput.duplicateMode,
      ),
    ]);
    const counts = validation.hasFileErrors
      ? { createdCount: 0, updatedCount: 0 }
      : await writeImportRows(context, object, validation.rows);
    const failedCount = failedRows(
      rows.length,
      validation.hasFileErrors,
      validation.errors,
    );
    const [completed] = await db
      .update(importJob)
      .set({
        status: 'completed',
        results: validation.errors,
        ...counts,
        skippedCount: validation.skippedCount,
        failedCount,
        completedAt: new Date(),
        updatedBy: context.userId,
      })
      .where(
        and(
          ...scopeConditions(importJobDefinition, context.workspaceId),
          eq(importJob.id, created.id),
        ),
      )
      .returning();
    if (completed === undefined)
      throw new Error('Import job was not completed');
    return wireJob(completed);
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Import failed';
    const [failed] = await db
      .update(importJob)
      .set({
        status: 'failed',
        results: [{ row: 1, column: 'file', message }],
        failedCount: rows.length,
        completedAt: new Date(),
        updatedBy: context.userId,
      })
      .where(
        and(
          ...scopeConditions(importJobDefinition, context.workspaceId),
          eq(importJob.id, created.id),
        ),
      )
      .returning();
    if (failed === undefined) throw error;
    return wireJob(failed);
  }
};

export const latestImport = async (
  workspaceId: string,
  objectName: string,
): Promise<ImportJob | null> => {
  const [job] = await db
    .select()
    .from(importJob)
    .where(
      and(
        ...scopeConditions(importJobDefinition, workspaceId),
        eq(importJob.objectName, importObjectNameSchema.parse(objectName)),
      ),
    )
    .orderBy(desc(importJob.createdAt), desc(importJob.id))
    .limit(1);
  return job === undefined ? null : wireJob(job);
};
