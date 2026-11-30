import { and, asc, eq, inArray, isNull } from 'drizzle-orm';

import { contract, contractLine } from '#/db/schema/contract';
import { customer } from '#/db/schema/customer';
import { priceLevel } from '#/db/schema/masterData';
import { productPrice } from '#/db/schema/product';
import type { Queryable } from '#/metadata/recordNumbering';
import { inForce } from './contractsInForce';
import { asMoney, type Money } from './money';

/**
 * What a customer pays for a product.
 *
 * **Decided, not observed.** The legacy subscription form shows the
 * customer's active contract beside the line grid and no write path was
 * reachable, so whether the contract's rates override the price level or are
 * only there to be read was never seen. This is the standard reading and the
 * only one under which a contract does anything: an active contract's rate for
 * a product wins, and the customer's price level is the fallback. If the live
 * system turns out to only display the contract, this file is where that is
 * one deleted lookup.
 *
 * The rates are read once per document rather than once per line: a twenty-line
 * invoice must not be twenty round trips.
 */
export type ContractRates = ReadonlyMap<string, Money>;

export const contractRates = async (
  tx: Queryable,
  workspaceId: string,
  customerId: string,
  at: Date = new Date(),
): Promise<ContractRates> => {
  const rows = await tx
    .select({
      productId: contractLine.productId,
      unitPrice: contractLine.unitPrice,
    })
    .from(contractLine)
    .innerJoin(contract, eq(contractLine.documentId, contract.id))
    .where(
      and(
        inForce(workspaceId, customerId, at),
        eq(contractLine.workspaceId, workspaceId),
        isNull(contractLine.deletedAt),
      ),
    )
    // Two active contracts can name the same product. The one agreed most
    // recently is the one in force, so it is read last and overwrites.
    .orderBy(asc(contract.createdAt));

  const rates = new Map<string, Money>();

  for (const row of rows) {
    const price = asMoney(row.unitPrice);

    if (price !== null) rates.set(row.productId, price);
  }

  return rates;
};

/**
 * A product's price on the levels other than the default, keyed by
 * `levelKey`. Read for all of one document's products at once, for the same
 * reason as the contract rates.
 */
export type LevelPrices = ReadonlyMap<string, Money>;

const levelKey = (productId: string, priceLevelId: string): string =>
  `${productId}:${priceLevelId}`;

export const levelPrices = async (
  tx: Queryable,
  workspaceId: string,
  productIds: string[],
): Promise<LevelPrices> => {
  if (productIds.length === 0) return new Map();

  const rows = await tx
    .select({
      productId: productPrice.productId,
      priceLevelId: productPrice.priceLevelId,
      price: productPrice.price,
    })
    .from(productPrice)
    .where(
      and(
        eq(productPrice.workspaceId, workspaceId),
        inArray(productPrice.productId, productIds),
        isNull(productPrice.deletedAt),
      ),
    );

  const prices = new Map<string, Money>();

  for (const row of rows) {
    const price = asMoney(row.price);

    if (price !== null) {
      prices.set(levelKey(row.productId, row.priceLevelId), price);
    }
  }

  return prices;
};

/** Everything a line's price can come from, read once per document. */
export type PriceBook = { contract: ContractRates; levels: LevelPrices };

/** The level a customer without one is on, whose price is the product's own. */
export const defaultPriceLevelId = async (
  tx: Queryable,
  workspaceId: string,
): Promise<string | null> => {
  const [row] = await tx
    .select({ id: priceLevel.id })
    .from(priceLevel)
    .where(
      and(
        eq(priceLevel.workspaceId, workspaceId),
        eq(priceLevel.isDefault, true),
        isNull(priceLevel.deletedAt),
      ),
    )
    .limit(1);

  return row?.id ?? null;
};

/**
 * The level a line is priced at: the one it names, else its customer's, else
 * the workspace default.
 */
export const lineLevel = async (
  tx: Queryable,
  workspaceId: string,
  customerId: string,
  requested: unknown,
): Promise<string | null> => {
  if (typeof requested === 'string') return requested;

  const [buyer] = await tx
    .select({ priceLevelId: customer.priceLevelId })
    .from(customer)
    .where(
      and(eq(customer.workspaceId, workspaceId), eq(customer.id, customerId)),
    )
    .limit(1);

  return buyer?.priceLevelId ?? defaultPriceLevelId(tx, workspaceId);
};

export type PricedProduct = { id: string; price: unknown };

/** A contract rate, else the price on the line's level, else the product's. */
export const priceFor = (
  product: PricedProduct,
  priceLevelId: string | null,
  book: PriceBook,
): Money | null =>
  book.contract.get(product.id) ??
  (priceLevelId === null
    ? undefined
    : book.levels.get(levelKey(product.id, priceLevelId))) ??
  asMoney(product.price);
