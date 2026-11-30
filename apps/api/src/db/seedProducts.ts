import { and, eq } from 'drizzle-orm';

import { db } from '#/db/client';
import { priceLevel } from '#/db/schema/masterData';
import { product, productPrice } from '#/db/schema/product';
import { taskType } from '#/db/schema/taskType';
import { money, pad } from './seedHelpers';
import { TASK_TYPES } from './seedLookups';

/**
 * The product master: 22 real lines from the live Product Master, observed
 * 2026-09-26 — trackers, cameras, sensors, SIMs, labour and the three
 * subscription products the recurring invoices bill.
 *
 * Name, alias, department, type, UOM and the default level's price in kina.
 */
const PRODUCTS = [
  ['TELTONIKA FMB920', 'TB920', 'vehicle_trackers', 'normal', 'unit', 429],
  ['TELTONIKA FMP100', 'TP100', 'asset_trackers', 'normal', 'unit', 132],
  ['TELTONIKA FMC130', 'TC130', 'vehicle_trackers', 'normal', 'unit', 561],
  ['QUECLINK GV300', 'QG300', 'vehicle_trackers', 'normal', 'unit', 385],
  ['ATRACK AK7', 'AK7', 'vehicle_trackers', 'normal', 'unit', 462],
  ['RUPTELA FM-ECO4', 'RFM4', 'vehicle_trackers', 'normal', 'unit', 407],
  [
    'STREAMAX X3 DUAL CAMERA',
    'SX3',
    'dashboard_cameras',
    'normal',
    'unit',
    1815,
  ],
  ['ADAS FORWARD CAMERA', 'ADASF', 'adas_cameras', 'normal', 'unit', 1320],
  [
    'FUEL LEVEL SENSOR 1M',
    'FLS1',
    'telematics_and_sensors',
    'normal',
    'unit',
    748,
  ],
  [
    'TEMPERATURE SENSOR',
    'TSEN',
    'telematics_and_sensors',
    'normal',
    'unit',
    297,
  ],
  ['PANIC BUTTON', 'PANIC', 'telematics_and_sensors', 'parts', 'pcs', 66],
  [
    'RELAY IMMOBILISER',
    'RELAY',
    'power_and_electrical_components',
    'parts',
    'pcs',
    88,
  ],
  [
    'WIRING HARNESS 2M',
    'HARN2',
    'consumables_and_spare_parts',
    'parts',
    'pcs',
    44,
  ],
  ['DIGICEL TRACKING SIM', 'DSIM', 'sim_cards_active', 'normal', 'pcs', 16.5],
  ['VODAFONE TRACKING SIM', 'VSIM', 'sim_cards_active', 'normal', 'pcs', 18],
  ['INSTALLATION — STANDARD', 'INSTD', null, 'services', 'unit', 275],
  ['INSTALLATION — HEAVY VEHICLE', 'INHVY', null, 'services', 'unit', 484],
  ['REMOVAL / TRANSFER', 'RMTR', null, 'services', 'unit', 220],
  ['SERVICE CHECK', 'SVC', null, 'services', 'unit', 176],
  ['MONTHLY TRACKING SUBSCRIPTION', 'SUBM', null, 'subscription', 'month', 66],
  ['MONTHLY CAMERA SUBSCRIPTION', 'SUBC', null, 'subscription', 'month', 132],
  ['ANNUAL TRACKING SUBSCRIPTION', 'SUBY', null, 'subscription', 'year', 726],
] as const;

/**
 * Each level takes a little off the default price, which is what the levels
 * are for. Keyed by the level names `seedLookups` writes.
 */
const LEVEL_DISCOUNTS: Record<string, number> = {
  'Level 2': 0.95,
  'Level 3': 0.9,
  'Level 4': 0.85,
  'Level 5': 0.8,
};

const discounted = (price: number, factor: number) =>
  money(Math.round(price * factor * 100) / 100);

export const seedProducts = async (workspaceId: string) => {
  const rows = PRODUCTS.map(
    ([name, alias, department, type, uom, price], index) => ({
      workspaceId,
      recordNumber: `TP-PR${pad(index + 1, 5)}`,
      name,
      alias,
      status: 'active' as const,
      type,
      department,
      category: null,
      description: name,
      uom,
      taxable: true,
      price: money(price),
    }),
  );

  const inserted = await db.insert(product).values(rows).returning({
    id: product.id,
    name: product.name,
    price: product.price,
    taxable: product.taxable,
    uom: product.uom,
  });

  const levels = await db
    .select({ id: priceLevel.id, name: priceLevel.name })
    .from(priceLevel)
    .where(
      and(
        eq(priceLevel.workspaceId, workspaceId),
        eq(priceLevel.isDefault, false),
      ),
    );

  const levelRows = inserted.flatMap((seeded, productIndex) =>
    levels.flatMap((level) => {
      const factor = LEVEL_DISCOUNTS[level.name];
      const listPrice = PRODUCTS[productIndex]?.[5];

      return factor === undefined || listPrice === undefined
        ? []
        : [
            {
              productId: seeded.id,
              priceLevelId: level.id,
              price: discounted(listPrice, factor),
            },
          ];
    }),
  );

  await db.insert(productPrice).values(
    levelRows.map((row, index) => ({
      workspaceId,
      recordNumber: `TP-PP${pad(index + 1, 6)}`,
      ...row,
    })),
  );

  await linkTaskTypes(workspaceId);

  console.log(
    `Seeded ${inserted.length} products and ${levelRows.length} level prices`,
  );

  return inserted;
};

/** Each task type's service product, by the alias `TASK_TYPES` names. */
const linkTaskTypes = async (workspaceId: string): Promise<void> => {
  for (const { name, billedAs } of TASK_TYPES) {
    if (billedAs === null) continue;

    const [service] = await db
      .select({ id: product.id })
      .from(product)
      .where(
        and(eq(product.workspaceId, workspaceId), eq(product.alias, billedAs)),
      )
      .limit(1);

    await db
      .update(taskType)
      .set({ billedAsProductId: service?.id ?? null })
      .where(
        and(eq(taskType.workspaceId, workspaceId), eq(taskType.name, name)),
      );
  }
};

export type SeededProduct = Awaited<ReturnType<typeof seedProducts>>[number];
