import type { ReportDefinition } from '#/modules/report/registry';
import { overdueInvoicesReport } from './overdueInvoices';
import { receivablesAgingReport } from './receivablesAging';
import { salesByMonthReport } from './salesByMonth';

/** The finance reports, over posted invoices. The report registry lists them. */
export const SALES_REPORTS: ReportDefinition[] = [
  receivablesAgingReport,
  overdueInvoicesReport,
  salesByMonthReport,
];
