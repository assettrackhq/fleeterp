import { sql } from 'drizzle-orm';
import { index, jsonb, pgTable, text, unique, uuid } from 'drizzle-orm/pg-core';

import { ASSET_STATUSES } from '#/modules/asset/assetStatus';
import { auditColumns, instant, liveRows, tenantColumns } from './_shared';
import { customer, customerDivision } from './customer';
import {
  assetLocation,
  assetName,
  assetType,
  simCardProvider,
} from './masterData';

/**
 * The one place a JSONB properties bag is right: the legacy system already
 * models per-asset-type fields as EAV (`asset_field_templates` +
 * `asset_properties`), because a tracker, a dashcam and a tinting job describe
 * genuinely different things.
 *
 * v2 keeps the model and fixes the typing — `properties` is validated against
 * FIELD_VALUE_SCHEMAS by the field's real FieldType, rather than stored as
 * loose text the way the legacy `sim_card_provider_id` is.
 */
export const asset = pgTable(
  'asset',
  {
    id: uuid().primaryKey().defaultRandom(),
    ...tenantColumns,
    recordNumber: text().notNull(),
    externalRef: text(),
    // Which of the workspace's asset types this is. Which custom properties
    // apply follows from it — in the legacy system through `asset_type_id` →
    // `asset_fields`, here through metadata.
    assetTypeId: uuid()
      .notNull()
      .references(() => assetType.id, { onDelete: 'restrict' }),
    customerId: uuid().references(() => customer.id, { onDelete: 'restrict' }),
    // The device model — "Atrack AL300" — from the `asset_name` catalogue.
    assetNameId: uuid()
      .notNull()
      .references(() => assetName.id, { onDelete: 'restrict' }),
    // What the device is fitted to, as the customer refers to it: a plate, a
    // vessel name, a plant number. The first column a dispatcher looks at.
    vehicleRefName: text(),
    // Where in this vehicle the device is fitted, as opposed to its depot.
    vehiclePosition: text(),
    assetLocationId: uuid().references(() => assetLocation.id, {
      onDelete: 'set null',
    }),
    customerDivisionId: uuid().references(() => customerDivision.id, {
      onDelete: 'set null',
    }),
    imei: text(),
    serialNumber: text(),
    simCardIccid: text(),
    mobileNo: text(),
    simProviderId: uuid().references(() => simCardProvider.id, {
      onDelete: 'set null',
    }),
    status: text({
      enum: ASSET_STATUSES,
    })
      .notNull()
      .default('installed'),
    purchaseDate: instant(),
    lastStockLocationId: uuid('last_stock_location_id').references(
      () => assetLocation.id,
      { onDelete: 'set null' },
    ),
    warrantyEndDate: instant(),
    installedAt: instant(),
    lastServiceAt: instant(),
    notes: text(),
    properties: jsonb().notNull().default({}),
    ...auditColumns,
  },
  (table) => [
    unique().on(table.workspaceId, table.recordNumber),
    // The order every list screen opens in. Because the index is already in
    // that order, a first page is a range scan of 50 rows rather than a scan
    // of the table and a top-N sort over 20,000.
    index().on(table.workspaceId, table.createdAt, table.id).where(liveRows),
    index().on(table.workspaceId, table.customerId).where(liveRows),
    index().on(table.workspaceId, table.status).where(liveRows),
    index().on(table.workspaceId, table.imei).where(liveRows),
    index().on(table.workspaceId, table.simCardIccid).where(liveRows),
    index().on(table.workspaceId, table.assetNameId).where(liveRows),
    index().on(table.workspaceId, table.assetTypeId).where(liveRows),
    index().on(table.workspaceId, table.assetLocationId).where(liveRows),
    index().on(table.workspaceId, table.customerDivisionId).where(liveRows),
    index().on(table.workspaceId, table.simProviderId).where(liveRows),
    // Custom properties are filterable, so the JSONB column is indexed in the
    // same migration that makes them filterable.
    index().using('gin', table.properties),
    // Free-text search is `ilike '%term%'`, which no btree index can answer —
    // the leading wildcard leaves nothing to seek on. A trigram index can, and
    // the planner combines one per column into a bitmap OR, which is the shape
    // `buildSearchCondition` emits. Every column marked `isSearchable` in the
    // catalogue needs one; `searchIndexes.test.ts` checks that none is missed.
    index('asset_record_number_trgm').using(
      'gin',
      sql`${table.recordNumber} gin_trgm_ops`,
    ),
    index('asset_vehicle_ref_name_trgm').using(
      'gin',
      sql`${table.vehicleRefName} gin_trgm_ops`,
    ),
    index('asset_serial_number_trgm').using(
      'gin',
      sql`${table.serialNumber} gin_trgm_ops`,
    ),
    index('asset_imei_trgm').using('gin', sql`${table.imei} gin_trgm_ops`),
    index('asset_sim_card_iccid_trgm').using(
      'gin',
      sql`${table.simCardIccid} gin_trgm_ops`,
    ),
  ],
);
