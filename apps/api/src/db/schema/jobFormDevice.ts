import { sql } from 'drizzle-orm';
import {
  index,
  pgTable,
  text,
  unique,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import { auditColumns, liveRows, tenantColumns } from './_shared';
import { asset } from './asset';
import { jobForm } from './jobForm';
import { simCard } from './simCard';

export const JOB_DEVICE_ACTIONS = ['install', 'replace', 'remove'] as const;

/** One device's part in a visit, including both sides of a replacement. */
export const jobFormDevice = pgTable(
  'job_form_device',
  {
    id: uuid().primaryKey().defaultRandom(),
    ...tenantColumns,
    recordNumber: text().notNull(),
    jobFormId: uuid()
      .notNull()
      .references(() => jobForm.id, { onDelete: 'cascade' }),
    deviceAction: text({ enum: JOB_DEVICE_ACTIONS }).notNull(),
    oldAssetId: uuid().references(() => asset.id, { onDelete: 'set null' }),
    newAssetId: uuid().references(() => asset.id, { onDelete: 'set null' }),
    vehiclePosition: text(),
    simCardId: uuid().references(() => simCard.id, { onDelete: 'set null' }),
    ...auditColumns,
  },
  (table) => [
    unique().on(table.workspaceId, table.recordNumber),
    index().on(table.workspaceId, table.createdAt, table.id).where(liveRows),
    index().on(table.workspaceId, table.jobFormId).where(liveRows),
    index().on(table.workspaceId, table.simCardId).where(liveRows),
    uniqueIndex()
      .on(table.workspaceId, table.jobFormId, table.simCardId)
      .where(sql`${table.simCardId} is not null and ${liveRows}`),
    uniqueIndex()
      .on(table.workspaceId, table.jobFormId, table.newAssetId)
      .where(sql`${table.newAssetId} is not null and ${liveRows}`),
    uniqueIndex()
      .on(table.workspaceId, table.jobFormId, table.oldAssetId)
      .where(sql`${table.oldAssetId} is not null and ${liveRows}`),
  ],
);
