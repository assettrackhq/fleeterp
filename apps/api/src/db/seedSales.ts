import { eq } from 'drizzle-orm';

import { db } from '#/db/client';
import { contract, contractLine } from '#/db/schema/contract';
import { customer } from '#/db/schema/customer';
import { invoice, invoiceLine } from '#/db/schema/invoice';
import { quotation, quotationLine } from '#/db/schema/quotation';
import { subscription, subscriptionLine } from '#/db/schema/subscription';
import { loadBillingSnapshot } from '#/modules/sales/billingSnapshot';
import type { BillingTerms } from '#/modules/sales/money';
import { multiply } from '#/modules/sales/money';
import {
  type LevelPrices,
  levelPrices,
  priceFor,
} from '#/modules/sales/pricing';
import { totalsOf } from '#/modules/sales/totals';
import { createRandom, insertInChunks, pad, pick } from './seedHelpers';
import { type SeededProduct, seedProducts } from './seedProducts';
import {
  contractRow,
  invoiceRow,
  quotationRow,
  type SeedCustomer,
  subscriptionRow,
} from './seedSalesRows';

/**
 * Demo records for the modules the second audit found (2026-09-26): the product
 * master and the four documents priced off it.
 *
 * Lines are priced and totalled by `priceFor` and `totalsOf` — the functions
 * the application itself uses — so a demo invoice says exactly what the same
 * invoice would say had someone typed it in. A seed with arithmetic of its own
 * is a second opinion on what an invoice adds up to.
 */
const NO_CONTRACT = new Map();

const buildLines = (
  workspaceId: string,
  documentId: string,
  prefix: string,
  sequence: { value: number },
  products: SeededProduct[],
  levels: LevelPrices,
  buyer: SeedCustomer,
  random: () => number,
  terms: BillingTerms,
) => {
  const count = 1 + Math.floor(random() * 3);

  const lines = Array.from({ length: count }, (_, position) => {
    const chosen = pick(products, random);
    const unitPrice = priceFor(chosen, buyer.priceLevelId, {
      contract: NO_CONTRACT,
      levels,
    });
    const quantity = 1 + Math.floor(random() * 3);

    sequence.value += 1;

    return {
      workspaceId,
      recordNumber: `${prefix}${pad(sequence.value, 6)}`,
      documentId,
      position,
      productId: chosen.id,
      // The legacy grid's first cell reads "Product Name & Description": the
      // line carries its own copy so a later rename of the product does not
      // rewrite what was quoted.
      description: chosen.name,
      priceLevelId: buyer.priceLevelId,
      unitPrice,
      uom: chosen.uom ?? 'pcs',
      quantity,
      amount: unitPrice === null ? null : multiply(unitPrice, quantity),
      taxable: chosen.taxable === true,
    };
  });

  return {
    lines: lines.map(({ taxable: _taxable, ...line }) => line),
    totals: totalsOf(lines, terms),
  };
};

type Line = ReturnType<typeof buildLines>['lines'][number];

export const seedSales = async (
  workspaceId: string,
  customers: SeedCustomer[],
): Promise<void> => {
  const random = createRandom(97);
  // The profile `seedProfile` wrote: the demo company prices every document
  // under the terms stamped on it.
  const terms = await loadBillingSnapshot(db, workspaceId);
  const products = await seedProducts(workspaceId);
  const levels = await levelPrices(
    db,
    workspaceId,
    products.map((seeded) => seeded.id),
  );
  const now = Date.now();

  // Each document gets its id up front so its lines can point at it in the
  // same insert pass — one round trip per table rather than one per document.
  type BuiltTotals = ReturnType<typeof buildLines>['totals'];

  const documentsOf = <Row, Extra>(
    count: number,
    build: (args: {
      workspaceId: string;
      index: number;
      customer: SeedCustomer;
      random: () => number;
      now: number;
    }) => Row,
    prefix: string,
    extra: (totals: BuiltTotals) => Extra,
  ) => {
    const sequence = { value: 0 };
    const lines: Line[] = [];

    const documents = Array.from({ length: count }, (_, index) => {
      const buyer = pick(customers, random);
      const row = build({ workspaceId, index, customer: buyer, random, now });
      const id = crypto.randomUUID();
      const built = buildLines(
        workspaceId,
        id,
        prefix,
        sequence,
        products,
        levels,
        buyer,
        random,
        terms,
      );

      lines.push(...built.lines);

      return { id, ...row, ...extra(built.totals) };
    });

    return { documents, lines };
  };

  // Priced documents keep the snapshot and totals their lines were built
  // under; a contract orders nothing, so it carries neither.
  const stamped = (totals: BuiltTotals) => ({ ...terms, ...totals });
  const unstamped = () => ({});

  const quotations = documentsOf(
    Number(process.env.SEED_QUOTATIONS ?? 120),
    quotationRow,
    'TP-QTL',
    stamped,
  );
  const invoices = documentsOf(
    Number(process.env.SEED_INVOICES ?? 140),
    invoiceRow,
    'TP-INVL',
    stamped,
  );
  const contracts = documentsOf(
    Number(process.env.SEED_CONTRACTS ?? 25),
    contractRow,
    'TP-CTL',
    unstamped,
  );
  const subscriptions = documentsOf(
    Number(process.env.SEED_SUBSCRIPTIONS ?? 90),
    subscriptionRow,
    'TP-SUBL',
    stamped,
  );

  await insertInChunks(quotations.documents, (chunk) =>
    db.insert(quotation).values(chunk),
  );
  await insertInChunks(quotations.lines, (chunk) =>
    db.insert(quotationLine).values(chunk),
  );

  await insertInChunks(invoices.documents, (chunk) =>
    db.insert(invoice).values(chunk),
  );
  await insertInChunks(invoices.lines, (chunk) =>
    db.insert(invoiceLine).values(chunk),
  );

  await insertInChunks(contracts.documents, (chunk) =>
    db.insert(contract).values(chunk),
  );
  // A contract line prices what may be sold; it orders none of it, so the
  // quantity and amount the other three carry are dropped here.
  await insertInChunks(contracts.lines, (chunk) =>
    db
      .insert(contractLine)
      .values(
        chunk.map(({ quantity: _quantity, amount: _amount, ...line }) => line),
      ),
  );

  // Each plan is sold under its customer's active contract, if there is one —
  // what `contractInForce` stamps on a plan created through the application.
  const activeContracts = new Map(
    contracts.documents
      .filter((document) => document.status === 'active')
      .map((document) => [document.customerId, document.id]),
  );

  await insertInChunks(subscriptions.documents, (chunk) =>
    db.insert(subscription).values(
      chunk.map((document) => ({
        ...document,
        contractId: activeContracts.get(document.customerId) ?? null,
      })),
    ),
  );
  await insertInChunks(subscriptions.lines, (chunk) =>
    db.insert(subscriptionLine).values(chunk),
  );

  console.log(
    `Seeded ${quotations.documents.length} quotations, ` +
      `${invoices.documents.length} invoices, ` +
      `${contracts.documents.length} contracts and ` +
      `${subscriptions.documents.length} subscriptions`,
  );
};

/** The customers a document can be raised for, and on what terms. */
export const loadSeedCustomers = async (
  workspaceId: string,
): Promise<SeedCustomer[]> =>
  db
    .select({
      id: customer.id,
      priceLevelId: customer.priceLevelId,
      paymentTerm: customer.paymentTerm,
    })
    .from(customer)
    .where(eq(customer.workspaceId, workspaceId));
