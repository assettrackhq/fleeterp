import {
  index,
  integer,
  jsonb,
  pgTable,
  text,
  unique,
  uuid,
} from 'drizzle-orm/pg-core';
import { auditColumns, instant, liveRows, tenantColumns } from './_shared';
import { simCardProvider, simCardType } from './masterData';

/**
 * The three SIM batch documents — receive, activation, deactivation.
 *
 * They are documents, not events: each one is also the cost record for its
 * batch (`total = price × qty`), each one is printed or mailed to the carrier,
 * and each one has a status of its own. The individual SIM points back at all
 * three, so its provenance reads from the row alone.
 *
 * What the three share — a carrier product, a price, a quantity and a total —
 * is declared once below. What differs is the status set and the dates, which
 * is exactly the part that must not be shared: an activation that could be
 * `posted` and a receive that could be `emailed` is a batch nobody can reason
 * about.
 */
const batchColumns = {
  id: uuid().primaryKey().defaultRandom(),
  ...tenantColumns,
  recordNumber: text().notNull(),
  externalRef: text(),
  // The legacy documents carry a free-text name ("REQUEST FOR ACTIVATION") and
  // a description that is usually a location code.
  name: text().notNull(),
  description: text(),
  providerId: uuid().references(() => simCardProvider.id, {
    onDelete: 'set null',
  }),
  simTypeId: uuid().references(() => simCardType.id, { onDelete: 'restrict' }),
  // Unit price, in micros like every other money value here.
  price: jsonb(),
  batchQty: integer().notNull().default(0),
  // Stored rather than computed on read: it is what the batch cost on the day
  // it was raised, and a later price change on the SIM type must not rewrite
  // history.
  total: jsonb(),
  ...auditColumns,
};

/**
 * A purchase batch from the carrier.
 *
 * The serials are a range, not a list: prefix + start + quantity, and the end
 * number falls out of them. Posting is what turns the range into stock — until
 * then the batch is a purchase, and `sim_card` has nothing in it.
 */
export const simCardReceive = pgTable(
  'sim_card_receive',
  {
    ...batchColumns,
    status: text({ enum: ['unposted', 'posted', 'canceled'] })
      .notNull()
      .default('unposted'),
    receiveDate: instant(),
    // `P` in the observed batch. Alphanumeric, and part of the serial the
    // carrier prints on the card.
    prefix: text(),
    batchStartNumber: text(),
    // Derived from start + quantity on write, kept because the carrier's
    // paperwork quotes it and a stored value is what a search can match.
    batchEndNumber: text(),
    /**
     * The carrier's ICCID range prefix, `89675031` in the observed data. A
     * column rather than a constant: it is the carrier's, not ours, and a
     * second carrier is a row rather than a deployment.
     */
    iccidPrefix: text().notNull().default('89675031'),
    postedAt: instant(),
  },
  (table) => [
    unique().on(table.workspaceId, table.recordNumber),
    index().on(table.workspaceId, table.createdAt, table.id).where(liveRows),
    index().on(table.workspaceId, table.status).where(liveRows),
  ],
);

/**
 * A request to the carrier to activate a set of SIMs.
 *
 * Which SIMs is the `simCardActivationId` on `sim_card` — a SIM joins the batch
 * the way any record joins any other, through a relation field the picker can
 * fill. Posting the batch is then one statement over the SIMs that point at it,
 * and there is no second list to keep in step with the first.
 */
export const simCardActivation = pgTable(
  'sim_card_activation',
  {
    ...batchColumns,
    status: text({
      enum: ['request', 'emailed', 'activated', 'canceled'],
    })
      .notNull()
      .default('request'),
    requestDate: instant(),
    activationDate: instant(),
    emailedAt: instant(),
  },
  (table) => [
    unique().on(table.workspaceId, table.recordNumber),
    index().on(table.workspaceId, table.createdAt, table.id).where(liveRows),
    index().on(table.workspaceId, table.status).where(liveRows),
  ],
);

/** The mirror image of an activation, down to its own SMTP account. */
export const simCardDeactivation = pgTable(
  'sim_card_deactivation',
  {
    ...batchColumns,
    status: text({
      enum: ['request', 'emailed', 'deactivated', 'canceled'],
    })
      .notNull()
      .default('request'),
    requestDate: instant(),
    deactivationDate: instant(),
    emailedAt: instant(),
  },
  (table) => [
    unique().on(table.workspaceId, table.recordNumber),
    index().on(table.workspaceId, table.createdAt, table.id).where(liveRows),
    index().on(table.workspaceId, table.status).where(liveRows),
  ],
);
