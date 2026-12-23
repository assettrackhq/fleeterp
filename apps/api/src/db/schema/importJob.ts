import {
  index,
  integer,
  jsonb,
  pgTable,
  text,
  uuid,
} from 'drizzle-orm/pg-core';
import { auditColumns, instant, liveRows, tenantColumns } from './_shared';

/** A resumable audit of one server-side CSV batch, including retryable input. */
export const importJob = pgTable(
  'import_job',
  {
    id: uuid().primaryKey().defaultRandom(),
    ...tenantColumns,
    objectName: text({ enum: ['customers', 'assets', 'sim-cards'] }).notNull(),
    fileName: text().notNull(),
    status: text({ enum: ['running', 'completed', 'failed'] })
      .notNull()
      .default('running'),
    duplicateMode: text({ enum: ['skip', 'update'] }).notNull(),
    columns: jsonb().notNull(),
    rows: jsonb().notNull(),
    results: jsonb().notNull().default([]),
    totalRows: integer().notNull(),
    createdCount: integer().notNull().default(0),
    updatedCount: integer().notNull().default(0),
    skippedCount: integer().notNull().default(0),
    failedCount: integer().notNull().default(0),
    startedAt: instant().notNull().defaultNow(),
    completedAt: instant(),
    ...auditColumns,
  },
  (table) => [
    index().on(table.workspaceId, table.createdAt, table.id).where(liveRows),
  ],
);
