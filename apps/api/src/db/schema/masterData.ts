import { sql } from 'drizzle-orm';
import {
  boolean,
  index,
  jsonb,
  pgTable,
  text,
  unique,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';

import { auditColumns, liveRows, tenantColumns } from './_shared';

/**
 * The lookup tables the operational records point at.
 *
 * Each of these is a real table with a record number, not a string typed into
 * a form: the legacy system administers all five from screens of their own
 * (`Modules/AssetName`, `Modules/AssetLocation`, `Modules/SimCardProvider`,
 * `Modules/SimCardType`), and an asset that says "Atrack AL300" in one row and
 * "ATrack AL-300" in the next cannot be counted.
 *
 * They reach the UI the same way every other object does — a metadata row and
 * the generic engine — so "add a device model" is a record a user creates, not
 * a deployment.
 */
export const assetName = pgTable(
  'asset_name',
  {
    id: uuid().primaryKey().defaultRandom(),
    ...tenantColumns,
    // TP-AN00034 in the live system.
    recordNumber: text().notNull(),
    name: text().notNull(),
    notes: text(),
    ...auditColumns,
  },
  (table) => [
    unique().on(table.workspaceId, table.recordNumber),
    unique().on(table.workspaceId, table.name),
  ],
);

export const assetLocation = pgTable(
  'asset_location',
  {
    id: uuid().primaryKey().defaultRandom(),
    ...tenantColumns,
    // TP-AL00006.
    recordNumber: text().notNull(),
    name: text().notNull(),
    notes: text(),
    ...auditColumns,
  },
  (table) => [
    unique().on(table.workspaceId, table.recordNumber),
    unique().on(table.workspaceId, table.name),
  ],
);

/**
 * The carrier. Its two mailing lists are what make a batch request auto-send:
 * `activationCcEmails` is nine addresses on Digicel in the live tenant.
 *
 * note: the CC lists are JSON arrays of addresses. A first-class "list of
 * e-mails" field type would render them better than the JSON viewer does; that
 * is a registry addition, not a shape change here.
 */
export const simCardProvider = pgTable(
  'sim_card_provider',
  {
    id: uuid().primaryKey().defaultRandom(),
    ...tenantColumns,
    // TP-SP00001.
    recordNumber: text().notNull(),
    name: text().notNull(),
    contactName: text(),
    contactNo: text(),
    contactEmail: text(),
    activationEmail: text(),
    activationCcEmails: jsonb(),
    deactivationEmail: text(),
    deactivationCcEmails: jsonb(),
    ...auditColumns,
  },
  (table) => [
    unique().on(table.workspaceId, table.recordNumber),
    unique().on(table.workspaceId, table.name),
  ],
);

/**
 * A carrier product — "50MB Tracking". It binds a provider to a unit price, and
 * that price is what the batch documents multiply by their quantity.
 *
 * The legacy numbering has providers and types drawing from one `TP-SP%05d`
 * sequence, which reads as an accident; types are numbered `TP-ST%05d` here.
 */
export const simCardType = pgTable(
  'sim_card_type',
  {
    id: uuid().primaryKey().defaultRandom(),
    ...tenantColumns,
    recordNumber: text().notNull(),
    name: text().notNull(),
    providerId: uuid()
      .notNull()
      .references(() => simCardProvider.id, { onDelete: 'restrict' }),
    // CURRENCY values are { amountMicros, currencyCode }.
    price: jsonb(),
    ...auditColumns,
  },
  (table) => [
    unique().on(table.workspaceId, table.recordNumber),
    index().on(table.workspaceId, table.providerId).where(liveRows),
  ],
);

/**
 * The price levels a customer sits on — Retail and four more in the live
 * system (`TP-LV00001`…`TP-LV00005`). One is the default: it is what a customer
 * without a level pays, and its price is the product's own `price`; every other
 * level is a row in `product_price`.
 */
export const priceLevel = pgTable(
  'price_level',
  {
    id: uuid().primaryKey().defaultRandom(),
    ...tenantColumns,
    recordNumber: text().notNull(),
    name: text().notNull(),
    isDefault: boolean().notNull().default(false),
    notes: text(),
    ...auditColumns,
  },
  (table) => [
    unique().on(table.workspaceId, table.recordNumber),
    unique().on(table.workspaceId, table.name),
    // One default per workspace: it is what a customer without a level pays.
    uniqueIndex('price_level_one_default')
      .on(table.workspaceId)
      .where(sql`is_default and deleted_at is null`),
  ],
);

/**
 * What kind of thing an asset is — nine in the live system (`TP-AT00001`
 * Standard Tracker … `TP-AT00009` Laminate). A document line names one too,
 * for what it is selling.
 */
export const assetType = pgTable(
  'asset_type',
  {
    id: uuid().primaryKey().defaultRandom(),
    ...tenantColumns,
    recordNumber: text().notNull(),
    name: text().notNull(),
    notes: text(),
    ...auditColumns,
  },
  (table) => [
    unique().on(table.workspaceId, table.recordNumber),
    unique().on(table.workspaceId, table.name),
  ],
);
