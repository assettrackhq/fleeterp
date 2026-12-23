import type { PgTable } from 'drizzle-orm/pg-core';

import { asset } from '#/db/schema/asset';
import { contract, contractLine } from '#/db/schema/contract';
import { creditNote, creditNoteLine } from '#/db/schema/creditNote';
import {
  customer,
  customerContact,
  customerDivision,
} from '#/db/schema/customer';
import { importJob } from '#/db/schema/importJob';
import { invoice, invoiceLine } from '#/db/schema/invoice';
import { jobForm } from '#/db/schema/jobForm';
import { jobFormDevice } from '#/db/schema/jobFormDevice';
import {
  assetLocation,
  assetName,
  assetType,
  priceLevel,
  simCardProvider,
  simCardType,
} from '#/db/schema/masterData';
import { payment } from '#/db/schema/payment';
import { product, productPrice } from '#/db/schema/product';
import { quotation, quotationLine } from '#/db/schema/quotation';
import {
  simCardActivation,
  simCardDeactivation,
  simCardReceive,
} from '#/db/schema/simBatch';
import { simCard } from '#/db/schema/simCard';
import { subscription, subscriptionLine } from '#/db/schema/subscription';
import { taskType } from '#/db/schema/taskType';

/**
 * The bridge between the metadata catalogue and the physical tables.
 *
 * `objectMetadata.tableName` is a string in the database; this map turns it
 * into a Drizzle table. Keeping the map explicit — rather than resolving a
 * table by name at runtime — is what makes a metadata row pointing at an
 * unregistered table fail loudly instead of building malformed SQL.
 */
export const OBJECT_TABLES = {
  customer,
  customer_contact: customerContact,
  customer_division: customerDivision,
  asset,
  asset_name: assetName,
  asset_location: assetLocation,
  job_form: jobForm,
  job_form_device: jobFormDevice,
  import_job: importJob,
  product,
  product_price: productPrice,
  quotation,
  quotation_line: quotationLine,
  invoice,
  invoice_line: invoiceLine,
  payment,
  credit_note: creditNote,
  credit_note_line: creditNoteLine,
  contract,
  contract_line: contractLine,
  subscription,
  subscription_line: subscriptionLine,
  sim_card: simCard,
  sim_card_receive: simCardReceive,
  sim_card_activation: simCardActivation,
  sim_card_deactivation: simCardDeactivation,
  sim_card_provider: simCardProvider,
  sim_card_type: simCardType,
  price_level: priceLevel,
  asset_type: assetType,
  task_type: taskType,
} as const satisfies Record<string, PgTable>;

export type ObjectTableName = keyof typeof OBJECT_TABLES;

export const getTable = (tableName: string): PgTable => {
  const table = OBJECT_TABLES[tableName as ObjectTableName];

  if (table === undefined) {
    throw new Error(`No table registered for object "${tableName}"`);
  }

  return table;
};
