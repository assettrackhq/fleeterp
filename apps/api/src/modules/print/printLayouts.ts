import type { PrintableObjectName } from '@fleeterp/contracts';

import { jobFormPrintLayout } from '#/modules/job-form/print';
import { SALES_PRINT_LAYOUTS } from '#/modules/sales/print/salesPrints';
import type { PrintLayout } from './printLayout';

/**
 * Every printable object and how it prints, keyed by `namePlural` — the same
 * key `PRINTABLE_OBJECTS` in the contracts uses, so an object the web app
 * offers a Print button for and one the server can render cannot drift apart:
 * the `Record` below does not compile with one missing.
 */
export const PRINT_LAYOUTS: Record<PrintableObjectName, PrintLayout> = {
  ...SALES_PRINT_LAYOUTS,
  'job-forms': jobFormPrintLayout,
};
