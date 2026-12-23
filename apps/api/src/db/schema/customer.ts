import {
  boolean,
  index,
  integer,
  pgTable,
  text,
  unique,
  uuid,
} from 'drizzle-orm/pg-core';

import { auditColumns, liveRows, tenantColumns } from './_shared';
import { priceLevel } from './masterData';

/**
 * Domain fields are real columns, not EAV rows. The metadata catalogue
 * describes them so the generic engine can render them; it does not store them.
 *
 * The column set follows the legacy `customers` table field for field —
 * including `firstname`/`lastname` beside
 * `business_name`, which reads like duplication until you see the list screen:
 * the person is who a dispatcher asks for, the business is who gets invoiced.
 *
 * Deliberate differences, each tracked in the audit:
 *  - `xxx_contacts` JSON blob dropped: `customer_contacts` is authoritative.
 *  - legacy `type` meant both "status" and "is this a reseller" — split in two.
 *  - the legacy customer number exists in two incompatible formats, so the
 *    imported value is kept as `externalRef` and a clean one is generated.
 *  - `tax_free` is stored as its positive, `gst`, because that is the way the
 *    form asks the question.
 */
export const customer = pgTable(
  'customer',
  {
    id: uuid().primaryKey().defaultRandom(),
    ...tenantColumns,
    recordNumber: text().notNull(),
    // The legacy "Reference Code" — the number the customer knows itself by.
    externalRef: text(),
    businessName: text().notNull(),
    firstName: text(),
    lastName: text(),
    status: text({ enum: ['potential', 'active', 'nonactive'] })
      .notNull()
      .default('potential'),
    isReseller: text({ enum: ['yes', 'no'] })
      .notNull()
      .default('no'),
    // Self-referencing: a customer's invoices can be redirected to another
    // customer acting as its reseller. `/resellers` in the legacy system is
    // this same table under a filter, not a second entity.
    resellerId: uuid(),
    email: text(),
    phone: text(),
    address: text(),
    address2: text(),
    city: text(),
    // Holds the country in practice (`PNG`), exactly as the legacy form does.
    state: text(),
    zip: text(),
    referredBy: text({
      enum: ['none', 'customer', 'friend', 'google', 'other', 'sign'],
    })
      .notNull()
      .default('none'),
    // Empty means the default level, which is what a new customer is stamped
    // with (modules/sales/rules.ts).
    priceLevelId: uuid().references(() => priceLevel.id, {
      onDelete: 'restrict',
    }),
    // Days. 26 is the house default in the live system.
    paymentTerm: integer().notNull().default(26),
    paymentRemindersEnabled: boolean().notNull().default(true),
    gst: boolean().notNull().default(true),
    taxNumber: text(),
    notes: text(),
    ...auditColumns,
  },
  (table) => [
    unique().on(table.workspaceId, table.recordNumber),
    index().on(table.workspaceId, table.createdAt, table.id).where(liveRows),
    index().on(table.workspaceId, table.status).where(liveRows),
    // Also the picker's order: a relation dropdown lists customers by name.
    index().on(table.workspaceId, table.businessName).where(liveRows),
    index().on(table.workspaceId, table.resellerId).where(liveRows),
  ],
);

/**
 * Up to five per customer in the legacy form. A contact carries both a phone
 * number and an e-mail, which is why the legacy `type` column ("telp"/"email")
 * is vestigial and not carried over.
 */
export const customerContact = pgTable(
  'customer_contact',
  {
    id: uuid().primaryKey().defaultRandom(),
    ...tenantColumns,
    recordNumber: text().notNull(),
    customerId: uuid()
      .notNull()
      .references(() => customer.id, { onDelete: 'cascade' }),
    name: text().notNull(),
    position: text(),
    email: text(),
    phone: text(),
    // The switchboard extension, dialled after the number connects.
    extension: text(),
    ...auditColumns,
  },
  (table) => [
    unique().on(table.workspaceId, table.recordNumber),
    index().on(table.workspaceId, table.createdAt, table.id).where(liveRows),
    index().on(table.workspaceId, table.customerId).where(liveRows),
  ],
);

/**
 * A customer's sub-companies, departments or sites. Assets and job forms are
 * attributed to one, which is how a 400-vehicle fleet is read by depot.
 *
 * The legacy asset form still shows an "Old Sub Company:" line holding the free
 * text this table replaced — the same migration, one system earlier.
 */
export const customerDivision = pgTable(
  'customer_division',
  {
    id: uuid().primaryKey().defaultRandom(),
    ...tenantColumns,
    recordNumber: text().notNull(),
    customerId: uuid()
      .notNull()
      .references(() => customer.id, { onDelete: 'cascade' }),
    name: text().notNull(),
    notes: text(),
    ...auditColumns,
  },
  (table) => [
    unique().on(table.workspaceId, table.recordNumber),
    index().on(table.workspaceId, table.createdAt, table.id).where(liveRows),
    index().on(table.workspaceId, table.customerId).where(liveRows),
  ],
);
