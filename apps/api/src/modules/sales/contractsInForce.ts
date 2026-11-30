import { and, desc, eq, gte, isNull, lte, or, type SQL } from 'drizzle-orm';

import { contract } from '#/db/schema/contract';
import type { Queryable } from '#/metadata/recordNumbering';

/**
 * A customer's contracts in force on a day: active, and — when dated — within
 * their dates. An open-ended contract is in force until someone ends it.
 */
export const inForce = (
  workspaceId: string,
  customerId: string,
  at: Date,
): SQL | undefined =>
  and(
    eq(contract.workspaceId, workspaceId),
    eq(contract.customerId, customerId),
    eq(contract.status, 'active'),
    isNull(contract.deletedAt),
    or(isNull(contract.startDate), lte(contract.startDate, at)),
    or(isNull(contract.endDate), gte(contract.endDate, at)),
  );

/**
 * The contract a new subscription is sold under: of those in force, the one
 * agreed most recently — the same one whose rates win in `contractRates`.
 */
export const contractInForce = async (
  tx: Queryable,
  workspaceId: string,
  customerId: string,
  at: Date = new Date(),
): Promise<string | null> => {
  const [row] = await tx
    .select({ id: contract.id })
    .from(contract)
    .where(inForce(workspaceId, customerId, at))
    .orderBy(desc(contract.createdAt))
    .limit(1);

  return row?.id ?? null;
};
