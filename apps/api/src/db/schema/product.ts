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
import { priceLevel } from './masterData';

/**
 * The product master — 132 rows in the live system, and the thing every priced
 * document line points at.
 *
 * Deliberate differences from the legacy `products` table:
 *  - The "Selling Price" grid is `price` for the default level and one
 *    `product_price` row per other level, not five pairs of columns: the
 *    levels are a list the business can extend.
 *  - Only the GST-inclusive price is stored. The legacy screen also keeps the
 *    exclusive one, which is the same number divided by 1.1 and a rounding
 *    difference nobody reconciles.
 *  - `department` and `category` are text, not foreign keys: they are flat
 *    lists in the legacy system with no attributes of their own.
 */
export const product = pgTable(
  'product',
  {
    id: uuid().primaryKey().defaultRandom(),
    ...tenantColumns,
    recordNumber: text().notNull(),
    name: text().notNull(),
    alias: text().notNull(),
    status: text({ enum: ['active', 'nonactive', 'deleted'] })
      .notNull()
      .default('active'),
    type: text({
      enum: [
        'normal',
        'package',
        'parts',
        'services',
        'subscription',
        'discount_amount',
        'discount_percent',
      ],
    })
      .notNull()
      .default('normal'),
    department: text(),
    category: text(),
    description: text(),
    barcode: text(),
    cost: jsonb(),
    uom: text().notNull().default('pcs'),
    taxable: boolean().notNull().default(true),
    price: jsonb(),
    notes: text(),
    ...auditColumns,
  },
  (table) => [
    unique().on(table.workspaceId, table.recordNumber),
    index().on(table.workspaceId, table.createdAt, table.id).where(liveRows),
    index().on(table.workspaceId, table.status, table.name).where(liveRows),
  ],
);

/**
 * A product's price on one level other than the default — the rest of the
 * legacy "Selling Price" grid. The default level's price is the product's own
 * `price`, so a line looks for a row here and falls back to that.
 *
 * GST inclusive, like every price in the system: the exclusive one is the same
 * number divided by 1.1 and a rounding difference nobody reconciles.
 */
export const productPrice = pgTable(
  'product_price',
  {
    id: uuid().primaryKey().defaultRandom(),
    ...tenantColumns,
    recordNumber: text().notNull(),
    productId: uuid()
      .notNull()
      .references(() => product.id, { onDelete: 'cascade' }),
    priceLevelId: uuid()
      .notNull()
      .references(() => priceLevel.id, { onDelete: 'restrict' }),
    price: jsonb().notNull(),
    ...auditColumns,
  },
  (table) => [
    unique().on(table.workspaceId, table.recordNumber),
    uniqueIndex().on(table.productId, table.priceLevelId).where(liveRows),
  ],
);
