/**
 * The catalogue, as data.
 *
 * Every object, field, label, status value and default column order the system
 * has is described here and in the files beside this one, and nowhere else. It
 * is separate from the seed script so that a test can build a workspace from
 * the same definitions the application ships with — a test against a
 * hand-written catalogue would prove something about the test.
 *
 * Field names, labels and every status value come from the legacy system,
 * because they are what the business already calls things.
 *
 * The objects are grouped the way the menu groups them, and the order below is
 * the order they are seeded and listed in.
 */
export * from './catalogue/fields';

import { assetObjects } from './catalogue/assets';
import { contractObjects } from './catalogue/contracts';
import { creditNoteObjects } from './catalogue/creditNotes';
import { customerObjects } from './catalogue/customers';
import type { SeedObject } from './catalogue/fields';
import { invoiceObjects } from './catalogue/invoices';
import { jobFormObjects } from './catalogue/jobForms';
import { masterDataObjects } from './catalogue/masterData';
import { paymentObjects } from './catalogue/payments';
import { productObjects } from './catalogue/products';
import { quotationObjects } from './catalogue/quotations';
import { simCardObjects } from './catalogue/simCards';
import { subscriptionObjects } from './catalogue/subscriptions';

export const SEED_OBJECTS: SeedObject[] = [
  ...customerObjects,
  ...assetObjects,
  ...jobFormObjects,
  ...quotationObjects,
  ...invoiceObjects,
  ...paymentObjects,
  ...creditNoteObjects,
  ...contractObjects,
  ...subscriptionObjects,
  ...simCardObjects,
  ...productObjects,
  ...masterDataObjects,
];
