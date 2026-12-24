import type { Dashboard, ObjectBreakdown } from '@fleeterp/contracts';
import { and, count, desc, eq, gte, isNull, sql } from 'drizzle-orm';

import { db } from '#/db/client';
import { asset } from '#/db/schema/asset';
import { customer } from '#/db/schema/customer';
import { combine } from '#/metadata/filterBuilder';
import { getField, getObject } from '#/metadata/metadataService';
import { getTable } from '#/metadata/objectRegistry';
import { getColumn, scopeConditions } from '#/metadata/objectTable';
import { isAssignedOnly, readScopeConditions } from '#/metadata/readScope';
import type { ActorContext } from '#/metadata/recordRules';
import { recentActivity } from './activityFeed';
import { getOnboarding } from './onboardingService';

/**
 * The four questions an operations morning starts with: who are we working
 * for, what is installed, what is booked, and what stock is left. A dashboard
 * that showed every object with a status would show seven — including the SIM
 * batches, which are a workflow rather than a population — so this list is
 * chosen rather than derived.
 */
const BREAKDOWN_OBJECTS = ['customers', 'assets', 'job-forms', 'sim-cards'];

const TREND_MONTHS = 12;
const TOP_CUSTOMER_COUNT = 5;

/**
 * One object counted by its status, in the status field's own order.
 *
 * The count is a grouped scan of `(workspace_id, status)` — the partial index
 * every list screen's status tab already needs — and the labels and tones come
 * from the field, so a renamed status renames here too.
 */
const breakdownFor = async (
  workspaceId: string,
  objectName: string,
  actor?: ActorContext,
): Promise<ObjectBreakdown> => {
  const object = await getObject(workspaceId, objectName);
  const statusColumn = getColumn(object, 'status');

  const rows = await db
    .select({ value: statusColumn, total: count() })
    .from(getTable(object.tableName))
    .where(
      combine(
        actor === undefined
          ? scopeConditions(object, workspaceId)
          : readScopeConditions(object, workspaceId, actor),
      ),
    )
    .groupBy(statusColumn);

  const counted = new Map(rows.map((row) => [String(row.value), row.total]));

  return {
    objectName: object.namePlural,
    label: object.labelPlural,
    icon: object.icon,
    total: rows.reduce((sum, row) => sum + row.total, 0),
    statuses: (getField(object, 'status').options ?? []).map((option) => ({
      value: option.value,
      label: option.label,
      tone: option.tone,
      count: counted.get(option.value) ?? 0,
    })),
  };
};

/**
 * Installations per month for the last year, including the months with none —
 * a quiet month is a fact about the business, and a chart that omits it draws
 * a straight line through the gap.
 */
const installsByMonth = async (
  workspaceId: string,
): Promise<Dashboard['installsByMonth']> => {
  const start = new Date();

  start.setUTCDate(1);
  start.setUTCHours(0, 0, 0, 0);
  start.setUTCMonth(start.getUTCMonth() - (TREND_MONTHS - 1));

  const month = sql<string>`to_char(date_trunc('month', ${asset.installedAt}), 'YYYY-MM')`;
  const rows = await db
    .select({ month, total: count() })
    .from(asset)
    .where(
      and(
        eq(asset.workspaceId, workspaceId),
        isNull(asset.deletedAt),
        gte(asset.installedAt, start),
      ),
    )
    .groupBy(month);

  const counted = new Map(rows.map((row) => [row.month, row.total]));

  return Array.from({ length: TREND_MONTHS }, (_, index) => {
    const at = new Date(start);

    at.setUTCMonth(start.getUTCMonth() + index);

    const key = at.toISOString().slice(0, 7);

    return { month: key, count: counted.get(key) ?? 0 };
  });
};

/** Who the fleet actually belongs to, biggest first. */
const topCustomers = async (
  workspaceId: string,
): Promise<Dashboard['topCustomers']> => {
  const rows = await db
    .select({
      id: customer.id,
      name: customer.businessName,
      assetCount: count(asset.id),
    })
    .from(asset)
    .innerJoin(customer, eq(customer.id, asset.customerId))
    .where(
      and(
        eq(asset.workspaceId, workspaceId),
        isNull(asset.deletedAt),
        isNull(customer.deletedAt),
      ),
    )
    .groupBy(customer.id, customer.businessName)
    .orderBy(desc(count(asset.id)))
    .limit(TOP_CUSTOMER_COUNT);

  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    assetCount: row.assetCount,
  }));
};

/**
 * The whole screen in one round trip. Every part of it is independent, so they
 * are issued together rather than in sequence.
 *
 * Each part is built only from objects the caller may read: the dashboard says
 * nothing a list screen would not, so it must not say what the caller's list
 * screens would refuse.
 */
export const getDashboard = async (
  workspaceId: string,
  canRead: (objectName: string) => boolean,
  actor?: ActorContext,
): Promise<Dashboard> => {
  // Field work does not include the business-wide setup or activity feed.
  if (isAssignedOnly(actor)) {
    return {
      onboarding: { steps: [] },
      breakdowns: canRead('job-forms')
        ? [await breakdownFor(workspaceId, 'job-forms', actor)]
        : [],
      installsByMonth: [],
      topCustomers: [],
      recentActivity: [],
    };
  }
  const [onboarding, breakdowns, installs, customers, activity] =
    await Promise.all([
      getOnboarding(workspaceId),
      Promise.all(
        BREAKDOWN_OBJECTS.filter(canRead).map((objectName) =>
          breakdownFor(workspaceId, objectName),
        ),
      ),
      canRead('assets') ? installsByMonth(workspaceId) : [],
      canRead('assets') && canRead('customers')
        ? topCustomers(workspaceId)
        : [],
      recentActivity(workspaceId, canRead),
    ]);

  return {
    onboarding,
    breakdowns,
    installsByMonth: installs,
    topCustomers: customers,
    recentActivity: activity,
  };
};
