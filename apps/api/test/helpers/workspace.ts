import { randomUUID } from 'node:crypto';

import { eq } from 'drizzle-orm';

import { db } from '#/db/client';
import { asset } from '#/db/schema/asset';
import { contract, contractLine } from '#/db/schema/contract';
import { creditNote, creditNoteLine } from '#/db/schema/creditNote';
import {
  customer,
  customerContact,
  customerDivision,
} from '#/db/schema/customer';
import { invoice, invoiceLine } from '#/db/schema/invoice';
import { jobForm } from '#/db/schema/jobForm';
import { legacyImport } from '#/db/schema/legacyImport';
import {
  assetLocation,
  assetName,
  assetType,
  priceLevel,
  simCardProvider,
  simCardType,
} from '#/db/schema/masterData';
import { fieldMetadata, objectMetadata, view } from '#/db/schema/metadata';
import { notification } from '#/db/schema/notification';
import { payment } from '#/db/schema/payment';
import { product } from '#/db/schema/product';
import { quotation, quotationLine } from '#/db/schema/quotation';
import { role } from '#/db/schema/role';
import {
  simCardActivation,
  simCardDeactivation,
  simCardReceive,
} from '#/db/schema/simBatch';
import { simCard } from '#/db/schema/simCard';
import { subscription, subscriptionLine } from '#/db/schema/subscription';
import { taskType } from '#/db/schema/taskType';
import {
  workspaceEmailAccount,
  workspaceProfile,
} from '#/db/schema/workspaceProfile';
import { seedCatalogue } from '#/db/seedCatalogue';
import { seedLookups } from '#/db/seedLookups';
import type { WriteContext } from '#/metadata/recordRules';
import { seedRoles } from '#/modules/role/seedRoles';

/**
 * A workspace of its own per test file, seeded from the catalogue the
 * application ships — the same `seedCatalogue` the deployment runs.
 *
 * Tests are then isolated by tenant rather than by a truncated database, which
 * is both faster and a closer match to production: if a query forgets its
 * `workspaceId`, a neighbouring test's rows are exactly what it will find.
 */
export const createTestWorkspace = async (): Promise<string> => {
  const workspaceId = randomUUID();

  await seedCatalogue(workspaceId);
  await seedRoles(workspaceId);
  await seedLookups(workspaceId);
  // Tests that raise documents rely on the PNG legacy terms the old code
  // hardcoded: kina, en-PG, 10% GST added on top. A workspace without a
  // profile refuses to raise documents, which a test about that asserts
  // directly.
  await db.insert(workspaceProfile).values({
    workspaceId,
    currencyCode: 'PGK',
    locale: 'en-PG',
    timeZone: 'Pacific/Port_Moresby',
    taxName: 'GST',
    taxRateBps: 1000,
    isTaxInclusive: false,
  });

  return workspaceId;
};

export const dropTestWorkspace = async (workspaceId: string): Promise<void> => {
  await db
    .delete(notification)
    .where(eq(notification.workspaceId, workspaceId));
  await db
    .delete(legacyImport)
    .where(eq(legacyImport.workspaceId, workspaceId));
  // Lines before documents, documents before the products and customers they
  // point at: the foreign keys are real, and `restrict` means the order is not
  // a matter of taste.
  await db.delete(payment).where(eq(payment.workspaceId, workspaceId));
  await db
    .delete(creditNoteLine)
    .where(eq(creditNoteLine.workspaceId, workspaceId));
  await db.delete(creditNote).where(eq(creditNote.workspaceId, workspaceId));
  await db.delete(invoiceLine).where(eq(invoiceLine.workspaceId, workspaceId));
  await db
    .delete(quotationLine)
    .where(eq(quotationLine.workspaceId, workspaceId));
  await db
    .delete(subscriptionLine)
    .where(eq(subscriptionLine.workspaceId, workspaceId));
  await db
    .delete(contractLine)
    .where(eq(contractLine.workspaceId, workspaceId));
  await db.delete(invoice).where(eq(invoice.workspaceId, workspaceId));
  await db.delete(quotation).where(eq(quotation.workspaceId, workspaceId));
  await db
    .delete(subscription)
    .where(eq(subscription.workspaceId, workspaceId));
  await db.delete(contract).where(eq(contract.workspaceId, workspaceId));
  await db.delete(product).where(eq(product.workspaceId, workspaceId));
  await db.delete(simCard).where(eq(simCard.workspaceId, workspaceId));
  await db
    .delete(simCardReceive)
    .where(eq(simCardReceive.workspaceId, workspaceId));
  await db
    .delete(simCardActivation)
    .where(eq(simCardActivation.workspaceId, workspaceId));
  await db
    .delete(simCardDeactivation)
    .where(eq(simCardDeactivation.workspaceId, workspaceId));
  await db.delete(jobForm).where(eq(jobForm.workspaceId, workspaceId));
  await db.delete(asset).where(eq(asset.workspaceId, workspaceId));
  await db
    .delete(customerContact)
    .where(eq(customerContact.workspaceId, workspaceId));
  await db
    .delete(customerDivision)
    .where(eq(customerDivision.workspaceId, workspaceId));
  await db.delete(customer).where(eq(customer.workspaceId, workspaceId));
  await db.delete(simCardType).where(eq(simCardType.workspaceId, workspaceId));
  await db
    .delete(simCardProvider)
    .where(eq(simCardProvider.workspaceId, workspaceId));
  await db.delete(assetName).where(eq(assetName.workspaceId, workspaceId));
  await db
    .delete(assetLocation)
    .where(eq(assetLocation.workspaceId, workspaceId));
  // After everything that points at them; a product's level prices went with
  // the product.
  await db.delete(priceLevel).where(eq(priceLevel.workspaceId, workspaceId));
  await db.delete(assetType).where(eq(assetType.workspaceId, workspaceId));
  await db.delete(taskType).where(eq(taskType.workspaceId, workspaceId));
  await db.delete(view).where(eq(view.workspaceId, workspaceId));
  await db.delete(role).where(eq(role.workspaceId, workspaceId));
  await db
    .delete(workspaceEmailAccount)
    .where(eq(workspaceEmailAccount.workspaceId, workspaceId));
  await db
    .delete(workspaceProfile)
    .where(eq(workspaceProfile.workspaceId, workspaceId));
  await db
    .delete(fieldMetadata)
    .where(eq(fieldMetadata.workspaceId, workspaceId));
  await db
    .delete(objectMetadata)
    .where(eq(objectMetadata.workspaceId, workspaceId));
};

/**
 * The write context procedures build from a session. Tests that exercise a
 * service directly need the same thing without an HTTP request.
 */
export const writeContextFor = (
  workspaceId: string,
  permissions: string[] = [
    'jobForm.changeStatus',
    'jobForm.complete',
    'simCard.post',
    'simCard.sendRequest',
    'sales.convert',
    'sales.post',
    'sales.pay',
    'sales.run',
  ],
): WriteContext => ({
  workspaceId,
  userId: randomUUID(),
  permissions: new Set(permissions),
});
