import type { ReportPage, ReportQuery } from '@fleeterp/contracts';
import { ORPCError } from '@orpc/server';

import { toWireValue } from '#/metadata/wireRow';
import { SALES_REPORTS } from '#/modules/sales/reports/salesReports';
import { assetAuditDetailReport, assetAuditStandardReport } from './assetAudit';
import { deviceStockReport } from './deviceStock';
import { type ReportColumn, resolveColumns } from './reportColumns';
import { simCardOnAssetReport } from './simCardOnAsset';

export type ReportDefinition = {
  name: string;
  label: string;
  description: string;
  icon: string;
  columns: ReportColumn[];
  /** Which column the status tab bar filters on, by its payload key. */
  statusColumn?: string;
  /**
   * What reading it takes beyond `report.read`. A report joins records the
   * caller could otherwise not list, so one over invoices asks for
   * `invoices:read` — the permission the invoice list itself asks for.
   */
  permission?: string;
  /**
   * The object this report is read one record at a time for, if any. A fleet
   * audit is a conversation about one customer's devices; run unscoped it is
   * about 20,000 rows belonging to nobody in particular.
   */
  scope?: { object: string; label: string };
  run: (
    workspaceId: string,
    query: ReportQuery,
  ) => Promise<{ rows: Record<string, unknown>[]; nextCursor: string | null }>;
};

/**
 * Every report there is, keyed by the name its URL carries.
 *
 * A written list rather than registration by side effect: a report that is
 * not here does not exist, which the compiler can see, and adding one is an
 * edit to this line rather than an `import` whose only purpose is to run. The
 * definitions import types back from this file, which erase, so the cycle is
 * a compile-time one only — the same arrangement as `metadata/recordRules`.
 */
const REPORTS: ReadonlyMap<string, ReportDefinition> = new Map(
  [
    simCardOnAssetReport,
    deviceStockReport,
    assetAuditStandardReport,
    assetAuditDetailReport,
    ...SALES_REPORTS,
  ].map((report) => [report.name, report]),
);

/** Who is reading: the tenant, and what they may see in it. */
export type ReportReader = {
  workspaceId: string;
  permissions: ReadonlySet<string>;
};

const isReadableBy = (
  report: ReportDefinition,
  permissions: ReadonlySet<string>,
): boolean =>
  report.permission === undefined || permissions.has(report.permission);

/** The reports this caller can run — the sidebar lists no others. */
export const listReports = (
  permissions: ReadonlySet<string>,
): ReportDefinition[] =>
  [...REPORTS.values()].filter((report) => isReadableBy(report, permissions));

export const getReport = (name: string): ReportDefinition => {
  const report = REPORTS.get(name);

  if (report === undefined) {
    throw new ORPCError('NOT_FOUND', { message: `No report named "${name}"` });
  }

  return report;
};

/** Runs a report and packages it with the metadata the client renders it by. */
export const runReport = async (
  reader: ReportReader,
  query: ReportQuery,
): Promise<ReportPage> => {
  const report = getReport(query.reportName);

  if (!isReadableBy(report, reader.permissions)) {
    throw new ORPCError('FORBIDDEN', {
      message: `You may not run ${report.label.toLowerCase()}`,
    });
  }

  const [fields, page] = await Promise.all([
    resolveColumns(reader.workspaceId, report.columns),
    report.run(reader.workspaceId, query),
  ]);

  const statusField = fields.find(
    (field) => field.name === report.statusColumn,
  );

  // The same conversion a record read does: Drizzle hands back `Date` objects,
  // and every Display component on the other side reads ISO strings. A report
  // that skipped this renders every date as a dash.
  const typeByColumn = new Map(fields.map((field) => [field.name, field.type]));
  const rows = page.rows.map((row) =>
    Object.fromEntries(
      Object.entries(row).map(([name, value]) => [
        name,
        toWireValue({ type: typeByColumn.get(name) ?? 'TEXT' }, value),
      ]),
    ),
  );

  return {
    label: report.label,
    scope:
      report.scope === undefined
        ? null
        : { objectName: report.scope.object, label: report.scope.label },
    fields,
    rows,
    statuses: (statusField?.options ?? []).map((option) => ({
      value: option.value,
      label: option.label,
      tone: option.tone,
    })),
    nextCursor: page.nextCursor,
  };
};
