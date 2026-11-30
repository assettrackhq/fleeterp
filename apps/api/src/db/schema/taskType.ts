import { boolean, pgTable, text, unique, uuid } from 'drizzle-orm/pg-core';

import { auditColumns, tenantColumns } from './_shared';
import { product } from './product';

export const TASK_TYPE_ASSET_ACTIONS = [
  'install',
  'service',
  'remove',
  'transfer',
  'reinstall',
  'none',
] as const;

/**
 * The work a job form records. In the live system a task type carries a
 * form-number prefix (`NEW`, `SRC`, `RMV`, `TRF`, `RIN`), a flag for whether it
 * involves an asset, and colours — a record with behaviour attached, not a
 * label.
 *
 * `assetAction` is v2's name for that behaviour: what completing the form does
 * to the asset master. The colours are the one attribute v2 does
 * not keep: nothing draws a relation in colour.
 *
 * Its own file rather than one of the lookups in `masterData.ts`, because it
 * points at a product and the product table already points at a lookup.
 */
export const taskType = pgTable(
  'task_type',
  {
    id: uuid().primaryKey().defaultRandom(),
    ...tenantColumns,
    recordNumber: text().notNull(),
    name: text().notNull(),
    formPrefix: text().notNull(),
    withAsset: boolean().notNull().default(true),
    assetAction: text({ enum: TASK_TYPE_ASSET_ACTIONS })
      .notNull()
      .default('none'),
    // What a completed job form of this type is invoiced as — the service
    // product on the one line `invoiceJobForm` raises.
    billedAsProductId: uuid().references(() => product.id, {
      onDelete: 'set null',
    }),
    notes: text(),
    ...auditColumns,
  },
  (table) => [
    unique().on(table.workspaceId, table.recordNumber),
    unique().on(table.workspaceId, table.name),
  ],
);
