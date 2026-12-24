import { sql } from 'drizzle-orm';
import {
  boolean,
  index,
  jsonb,
  pgTable,
  text,
  unique,
  uuid,
} from 'drizzle-orm/pg-core';
import { auditColumns, instant, liveRows, tenantColumns } from './_shared';
import { asset } from './asset';
import { customer } from './customer';
import { taskType } from './taskType';

/**
 * The work order a technician fills in on site — the operational core of the
 * product.
 *
 * Deliberate differences from the legacy `job_forms` table:
 *  - One table still serves both variants, keyed by `type`, because that is
 *    what the business treats as one document. What does *not* carry over is
 *    the legacy habit of giving a tracking form three `tint_*` foreign keys
 *    defaulted to "None": variant-specific fields live in `details`.
 *  - The 26 checklist booleans are one JSONB column rather than 26 columns.
 *    They are a liability record read as a set, never queried individually.
 *  - `oldAssetId` / `newAssetId` are real foreign keys. A device swap is the
 *    reason this module exists, so both sides of it are modelled.
 *
 * Unobserved: what the `completed` transition writes back to the asset
 * master. The transition is guarded here; the write-back is
 * not implemented because it was never observed.
 */
export const jobForm = pgTable(
  'job_form',
  {
    id: uuid().primaryKey().defaultRandom(),
    ...tenantColumns,
    recordNumber: text().notNull(),
    externalRef: text(),
    type: text({ enum: ['tracking', 'tinting'] })
      .notNull()
      .default('tracking'),
    // The four statuses the live system has, in lifecycle order. There is no
    // "cancelled": a job form that should not have been raised is deleted, and
    // the activity log keeps it.
    status: text({
      enum: ['prepared', 'signed', 'programmed', 'completed'],
    })
      .notNull()
      .default('prepared'),
    // What the visit is for, and what completing it does to the asset.
    taskTypeId: uuid()
      .notNull()
      .references(() => taskType.id, { onDelete: 'restrict' }),
    jobDate: instant(),
    // Local wall-clock time at the customer site, so it is not a timestamp:
    // "started at 08:30" does not move when the server's zone does.
    startTime: text(),
    // note: the legacy form takes up to five technicians from the user table.
    // Until users are in the object catalogue this is the name as written on
    // the form.
    technician: text(),
    customerId: uuid().references(() => customer.id, { onDelete: 'restrict' }),
    // Labelled "Vessel No/Name" on the form — it is a plate on a truck and a
    // name on a boat.
    vehicleNo: text(),
    makeModel: text(),
    colour: text(),
    vehicleYear: text(),
    transmission: text({ enum: ['na', 'automatic', 'manual'] })
      .notNull()
      .default('na'),
    oldAssetId: uuid().references(() => asset.id, { onDelete: 'set null' }),
    newAssetId: uuid().references(() => asset.id, { onDelete: 'set null' }),
    assetNote: text(),
    // Free text for task type "Other task", which is what the option means.
    otherTask: text(),
    installEndAt: instant(),
    trackerMl: text(),
    stickerSupplied: boolean().notNull().default(false),
    commissionedBy: text(),
    // Pre-installation, final and external checks, as one map of booleans.
    checklists: jsonb().notNull().default({}),
    // Variant-specific fields: the tinting form's installation place, material
    // and laminate level live here rather than as columns a tracking form
    // would carry empty.
    details: jsonb().notNull().default({}),
    // Uploaded installation evidence, using the same descriptors as signatures.
    photos:
      jsonb().$type<
        {
          id: string;
          name: string;
          path: string;
          mimeType: string;
          sizeBytes: number;
        }[]
      >(),
    authorizationName: text(),
    // SIGNATURE values are file descriptors, so the column is JSONB.
    authorizationSignature: jsonb(),
    clientName: text(),
    clientSignature: jsonb(),
    completedAt: instant(),
    notes: text(),
    ...auditColumns,
  },
  (table) => [
    unique().on(table.workspaceId, table.recordNumber),
    index().on(table.workspaceId, table.createdAt, table.id).where(liveRows),
    // The list screen's default query is "open forms, newest first", and its
    // tabs are status filters — so status leads the index and the date follows.
    index().on(table.workspaceId, table.status, table.jobDate).where(liveRows),
    index().on(table.workspaceId, table.customerId).where(liveRows),
    index().on(table.workspaceId, table.type).where(liveRows),
    index().on(table.workspaceId, table.taskTypeId).where(liveRows),
    // An asset's detail page asks for the forms on both sides of a swap, and
    // each question was a scan of every job form in the workspace.
    index().on(table.workspaceId, table.oldAssetId).where(liveRows),
    index().on(table.workspaceId, table.newAssetId).where(liveRows),
    index('job_form_record_number_trgm').using(
      'gin',
      sql`${table.recordNumber} gin_trgm_ops`,
    ),
    index('job_form_vehicle_no_trgm').using(
      'gin',
      sql`${table.vehicleNo} gin_trgm_ops`,
    ),
  ],
);
