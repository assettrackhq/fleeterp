import { and, eq, isNull, type SQL, sql } from 'drizzle-orm';
import type { AnyPgColumn } from 'drizzle-orm/pg-core';

import { invoice } from '#/db/schema/invoice';
import type { Money } from '../money';

/** A stored money value's micros, as a number SQL can add. */
export const microsOf = (column: AnyPgColumn): SQL<number> =>
  sql`coalesce((${column} ->> 'amountMicros')::bigint, 0)`;

/**
 * The sum of some micros over a group, as the money value every cell of a
 * currency column holds — optionally only over the rows `where` admits, which
 * is how one grouped query yields every aging bucket at once. A bucket no row
 * falls in is null rather than zero, so an aged-debtors row reads as the
 * buckets that owe something.
 *
 * The caller groups by the document's own `currency_code`, so a group never
 * mixes currencies and the sum carries the currency it was added in.
 */
export const moneySum = (
  micros: SQL,
  currency: AnyPgColumn,
  where: SQL = sql`true`,
): SQL<Money | null> =>
  sql`case when count(*) filter (where ${where}) = 0 then null else jsonb_build_object(
    'amountMicros', sum(${micros}) filter (where ${where}),
    'currencyCode', max(${currency})
  ) end`;

/**
 * The day an invoice falls due. `dueDate` is stamped when the invoice is
 * dated; one raised with no date falls due the day it was posted.
 */
const dueOn = sql`(coalesce(${invoice.dueDate}, ${invoice.invoiceDate}, ${invoice.postedAt}) at time zone 'UTC')::date`;

/** Whole days since the invoice fell due: negative while it is not yet due. */
export const daysOverdue: SQL<number> = sql`((now() at time zone 'UTC')::date - ${dueOn})`;

/**
 * What the customer still owes: posted invoices with a balance left on them.
 *
 * `balanceDue` is recomputed from payments and posted credit notes on every
 * write that touches either (`invoiceBalance.ts`), so the receivables reports
 * read it rather than re-adding payments — the ledger and the reports cannot
 * disagree. A draft owes nothing yet, and a paid or credited one is `paid` or
 * `canceled`, not `posted`.
 */
export const openReceivables = (workspaceId: string): SQL | undefined =>
  and(
    eq(invoice.workspaceId, workspaceId),
    isNull(invoice.deletedAt),
    eq(invoice.status, 'posted'),
    sql`${microsOf(invoice.balanceDue)} > 0`,
  );
