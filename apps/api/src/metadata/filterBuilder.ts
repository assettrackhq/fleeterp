import {
  FILTER_OPERATORS_BY_FIELD_TYPE,
  type FieldMetadata,
  type FilterOperator,
  type ViewFilter,
} from '@fleeterp/contracts';
import { assertNever } from '@fleeterp/shared';
import { ORPCError } from '@orpc/server';
import {
  and,
  eq,
  gt,
  gte,
  ilike,
  inArray,
  isNotNull,
  isNull,
  lt,
  lte,
  ne,
  not,
  notInArray,
  or,
  type SQL,
  type SQLWrapper,
  sql,
} from 'drizzle-orm';
import type { AnyPgColumn } from 'drizzle-orm/pg-core';

import { asDayCount, asList, asPair, asText, boundsFor } from './filterValues';

const DAY_MS = 86_400_000;

/**
 * A filter becomes SQL here, and nowhere else.
 *
 * The operator table is imported from `@fleeterp/contracts` — the same file the
 * filter dropdown reads. An operator the UI cannot offer is an operator this
 * function rejects, because there is only one list.
 */
const assertOperatorAllowed = (
  field: FieldMetadata,
  operator: FilterOperator,
): void => {
  const allowed: readonly FilterOperator[] =
    FILTER_OPERATORS_BY_FIELD_TYPE[field.type];

  if (!allowed.includes(operator)) {
    throw new ORPCError('BAD_REQUEST', {
      message: `Operator "${operator}" is not valid for ${field.type} field "${field.name}"`,
    });
  }
};

/**
 * What the comparison is made *on*. Money lives in a JSONB column, so ordering
 * it means reading the amount back out as a number rather than comparing two
 * JSON documents.
 */
const targetFor = (column: AnyPgColumn, field: FieldMetadata): SQLWrapper =>
  field.type === 'CURRENCY'
    ? sql`((${column} ->> 'amountMicros')::numeric)`
    : column;

// LIKE metacharacters in user input must match literally, or a search for "50%"
// silently becomes a wildcard.
const escapeLike = (value: string): string =>
  value.replace(/[\\%_]/g, (match) => `\\${match}`);

export const buildFilterCondition = (
  column: AnyPgColumn,
  field: FieldMetadata,
  filter: ViewFilter,
): SQL | undefined => {
  assertOperatorAllowed(field, filter.operator);

  const target = targetFor(column, field);
  const isDay = field.type === 'DATE';
  const bounds = (value: unknown) => boundsFor(field, value);

  switch (filter.operator) {
    case 'is': {
      const { lower, upper } = bounds(filter.value);

      // A day is a range, so "is 1 June" is not an equality test.
      return isDay
        ? and(gte(target, lower), lte(target, upper))
        : eq(target, lower);
    }
    case 'isNot': {
      const { lower, upper } = bounds(filter.value);

      return isDay
        ? or(lt(target, lower), gt(target, upper))
        : ne(target, lower);
    }
    case 'contains':
      return ilike(column, `%${escapeLike(asText(filter.value))}%`);
    case 'doesNotContain':
      return not(ilike(column, `%${escapeLike(asText(filter.value))}%`));
    case 'startsWith':
      return ilike(column, `${escapeLike(asText(filter.value))}%`);
    // "after 1 June" means after the end of that day, "before 1 June" before
    // its start — the strict operators take the far edge.
    case 'gt':
      return gt(target, bounds(filter.value).upper);
    case 'gte':
      return gte(target, bounds(filter.value).lower);
    case 'lt':
      return lt(target, bounds(filter.value).lower);
    case 'lte':
      return lte(target, bounds(filter.value).upper);
    case 'between': {
      const [from, to] = asPair(filter.value);

      return and(
        gte(target, bounds(from).lower),
        lte(target, bounds(to).upper),
      );
    }
    case 'inNextDays': {
      const today = new Date();

      today.setUTCHours(0, 0, 0, 0);
      return and(
        gte(target, today),
        lte(
          target,
          new Date(
            today.getTime() + (asDayCount(filter.value) + 1) * DAY_MS - 1,
          ),
        ),
      );
    }
    case 'isEmpty':
      return isNull(column);
    case 'isNotEmpty':
      return isNotNull(column);
    case 'isAnyOf':
      return inArray(column, asList(filter.value));
    case 'isNoneOf':
      return notInArray(column, asList(filter.value));
    default:
      return assertNever(filter.operator);
  }
};

/**
 * Free-text search runs over the fields metadata marks as searchable, so
 * adding a searchable field is a metadata change rather than a code change.
 */
export const buildSearchCondition = (
  searchableColumns: AnyPgColumn[],
  search: string,
): SQL | undefined => {
  if (searchableColumns.length === 0) return undefined;

  const pattern = `%${escapeLike(search)}%`;

  return sql`(${sql.join(
    searchableColumns.map((column) => ilike(column, pattern)),
    sql` or `,
  )})`;
};

export const combine = (conditions: (SQL | undefined)[]): SQL | undefined =>
  and(
    ...conditions.filter(
      (condition): condition is SQL => condition !== undefined,
    ),
  );
