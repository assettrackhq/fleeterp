import { sql } from 'drizzle-orm';
import { index, jsonb, pgTable, text, unique, uuid } from 'drizzle-orm/pg-core';
import { auditColumns, instant, liveRows, tenantColumns } from './_shared';
import { asset } from './asset';
import { simCardProvider, simCardType } from './masterData';
import {
  simCardActivation,
  simCardDeactivation,
  simCardReceive,
} from './simBatch';

/**
 * The individual SIM in stock, from carrier delivery to deactivation.
 *
 * The one structural change worth naming: `assetId` is a real foreign key. The
 * legacy "SIM Card On Assets" screen joins SIM to asset by comparing ICCID
 * strings, so one typo in a free-text property silently orphans a SIM — risk
 * D1 in the audit. The ICCID stays, as an identifier to read and search; it is
 * no longer what the join depends on. The tracker IMEI remains a separate
 * field on the asset.
 *
 * The three batch documents (receive, activation, deactivation) each leave a
 * foreign key here, so a SIM's provenance reads from the row alone — and the
 * batch that stamped a date is one join away, which is where the actor for that
 * stage is too. The legacy system repeats an actor column per stage on the SIM;
 * here that is the batch's own `createdBy`.
 */
export const simCard = pgTable(
  'sim_card',
  {
    id: uuid().primaryKey().defaultRandom(),
    ...tenantColumns,
    recordNumber: text().notNull(),
    externalRef: text(),
    serialNumber: text().notNull(),
    iccid: text(),
    msisdn: text(),
    providerId: uuid().references(() => simCardProvider.id, {
      onDelete: 'set null',
    }),
    // The carrier's product — "50MB Tracking" — which is also where the unit
    // price comes from.
    simTypeId: uuid().references(() => simCardType.id, {
      onDelete: 'set null',
    }),
    // CURRENCY values are { amountMicros, currencyCode }; no float touches
    // money, so the column is JSONB rather than numeric.
    price: jsonb(),
    // The three statuses the stock screen has. The batch documents have their
    // own (request · emailed · activated · canceled) and are not modelled yet.
    status: text({
      enum: ['blank', 'active', 'deactivate'],
    })
      .notNull()
      .default('blank'),
    receivedAt: instant(),
    activatedAt: instant(),
    deactivatedAt: instant(),
    // Which batch put the SIM in stock, which one asked the carrier to turn it
    // on, and which one asked for it to be turned off. `restrict` on the
    // receive batch: deleting a purchase whose stock exists would orphan it.
    simCardReceiveId: uuid().references(() => simCardReceive.id, {
      onDelete: 'restrict',
    }),
    simCardActivationId: uuid().references(() => simCardActivation.id, {
      onDelete: 'set null',
    }),
    simCardDeactivationId: uuid().references(() => simCardDeactivation.id, {
      onDelete: 'set null',
    }),
    assetId: uuid().references(() => asset.id, { onDelete: 'set null' }),
    notes: text(),
    ...auditColumns,
  },
  (table) => [
    unique().on(table.workspaceId, table.recordNumber),
    unique().on(table.workspaceId, table.serialNumber),
    index().on(table.workspaceId, table.createdAt, table.id).where(liveRows),
    index().on(table.workspaceId, table.status).where(liveRows),
    index().on(table.workspaceId, table.iccid).where(liveRows),
    index().on(table.workspaceId, table.assetId).where(liveRows),
    // One index per batch a SIM can belong to: a posted batch's detail screen
    // lists its own stock, which is a filter on exactly these columns.
    index().on(table.workspaceId, table.simCardReceiveId).where(liveRows),
    index().on(table.workspaceId, table.simCardActivationId).where(liveRows),
    index().on(table.workspaceId, table.simCardDeactivationId).where(liveRows),
    index().on(table.workspaceId, table.providerId).where(liveRows),
    index().on(table.workspaceId, table.simTypeId).where(liveRows),
    index('sim_card_record_number_trgm').using(
      'gin',
      sql`${table.recordNumber} gin_trgm_ops`,
    ),
    index('sim_card_serial_number_trgm').using(
      'gin',
      sql`${table.serialNumber} gin_trgm_ops`,
    ),
    index('sim_card_iccid_trgm').using('gin', sql`${table.iccid} gin_trgm_ops`),
  ],
);
