import { integer, jsonb, text, uuid } from 'drizzle-orm/pg-core';
import { auditColumns, tenantColumns } from './_shared';
import { customer, customerDivision } from './customer';
import { assetType, priceLevel } from './masterData';
import { product } from './product';

/**
 * The columns the four sales documents share.
 *
 * Declared once for the same reason `tenantColumns` is: a document that quietly
 * omits its customer, or stores its total as a float, is the class of defect
 * this rewrite exists to remove (CONTRIBUTING.md, rule 5).
 */
export const documentPartyColumns = {
  customerId: uuid()
    .notNull()
    .references(() => customer.id, { onDelete: 'restrict' }),
  divisionId: uuid().references(() => customerDivision.id, {
    onDelete: 'set null',
  }),
};

/**
 * The months the document is for, as MONTH values (`YYYY-MM`). Text, so the
 * pair compares in calendar order without a conversion.
 */
export const documentPeriodColumns = {
  billingPeriodFrom: text(),
  billingPeriodTo: text(),
};

/** Money is `{ amountMicros, currencyCode }`, so every total is JSONB. */
export const documentTotalColumns = {
  subtotal: jsonb(),
  taxTotal: jsonb(),
  total: jsonb(),
};

/**
 * A line on a priced document. `documentId` is not here — each line table names
 * its own parent, which is what makes the foreign key a real one.
 */
export const documentLineColumns = {
  id: uuid().primaryKey().defaultRandom(),
  ...tenantColumns,
  recordNumber: text().notNull(),
  position: integer().notNull().default(0),
  productId: uuid()
    .notNull()
    .references(() => product.id, { onDelete: 'restrict' }),
  description: text(),
  assetTypeId: uuid().references(() => assetType.id, { onDelete: 'set null' }),
  // Stamped from the customer when the line is added (modules/sales/lineRules).
  priceLevelId: uuid().references(() => priceLevel.id, {
    onDelete: 'restrict',
  }),
  unitPrice: jsonb(),
  uom: text().notNull().default('pcs'),
  ...auditColumns,
};

/** Everything a line that is actually ordered carries on top of that. */
export const orderedLineColumns = {
  quantity: integer().notNull().default(1),
  amount: jsonb(),
};
