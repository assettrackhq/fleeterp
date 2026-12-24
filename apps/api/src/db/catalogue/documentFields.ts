import type { SeedField, SeedObject } from './fields';
import {
  auditFields,
  customerRelation,
  idField,
  lookupRelation,
  recordNumberField,
} from './fields';
import { uomOptions } from './options';

/**
 * What a contract, a quotation, an invoice and a subscription have in common.
 *
 * All four are the same document in the legacy system: a customer, a list of
 * product lines priced at that customer's level, and a total with GST on top.
 * Observed on 2026-09-26 under an account that can see them — the first audit
 * could not.
 *
 * They are four objects rather than one with a `type` column because their
 * statuses are four different lifecycles and their numbers four different
 * sequences. What they share is written once, here.
 */

/**
 * Who the document is for. One relation, not two: a reseller is a customer row
 * with `isReseller` set, which is why the legacy Resellers screen shows customer
 * numbers (TP-C000042). The picker on all four documents is labelled
 * "Customer/Reseller" for the same reason.
 */
export const documentPartyFields: SeedField[] = [
  { ...customerRelation('Customer / reseller'), isNullable: false },
  {
    name: 'divisionId',
    label: 'Sub company / division',
    type: 'RELATION_TO_ONE',
    relation: {
      targetObjectName: 'customer-divisions',
      targetFieldName: 'id',
      onDelete: 'SET_NULL',
      // A division belongs to the customer already chosen.
      scope: { sourceFieldName: 'customerId', targetFieldName: 'customerId' },
    },
  },
];

/**
 * The legacy "Add Billing Period" control on all four documents: a month and a
 * year, twice. Typed on a quotation, an invoice or a contract; on a
 * subscription it is the period the next run bills, and follows "Next run".
 */
export const documentPeriodFields = ({
  isReadOnly = false,
}: {
  isReadOnly?: boolean;
} = {}): SeedField[] => [
  {
    name: 'billingPeriodFrom',
    label: 'Billing period from',
    type: 'MONTH',
    isReadOnly,
  },
  {
    name: 'billingPeriodTo',
    label: 'Billing period to',
    type: 'MONTH',
    isReadOnly,
  },
];

/**
 * The three money fields every priced document carries.
 *
 * Stamped on write from the lines, never typed: a total that can be edited is
 * the one number in the system allowed to disagree with its own inputs. The
 * company names the tax on its profile and a line can be non-taxable, so the
 * tax is stored rather than derived on read.
 */
export const documentTotalFields: SeedField[] = [
  { name: 'subtotal', label: 'Subtotal', type: 'CURRENCY', isReadOnly: true },
  { name: 'taxTotal', label: 'Tax', type: 'CURRENCY', isReadOnly: true },
  { name: 'total', label: 'Total amount', type: 'CURRENCY', isReadOnly: true },
];

/**
 * A line on a priced document: the product, what it is being sold as, and the
 * arithmetic. `amount` is `unitPrice × quantity`, stamped for the same reason
 * the totals are.
 */
const lineFields = (
  parentObjectName: string,
  parentLabel: string,
  options: { hasQuantity: boolean },
): SeedField[] => [
  idField,
  recordNumberField('Line no.'),
  {
    name: 'documentId',
    label: parentLabel,
    type: 'RELATION_TO_ONE',
    isNullable: false,
    relation: {
      targetObjectName: parentObjectName,
      targetFieldName: 'id',
      onDelete: 'CASCADE',
    },
  },
  {
    name: 'position',
    label: '#',
    type: 'NUMBER',
    isNullable: false,
    defaultValue: 0,
  },
  {
    name: 'productId',
    label: 'Product',
    type: 'RELATION_TO_ONE',
    isNullable: false,
    relation: {
      targetObjectName: 'products',
      targetFieldName: 'id',
      onDelete: 'RESTRICT',
    },
  },
  {
    // Copied off the product when the line is added, then editable: a quotation
    // printed last year has to keep saying what it said, even after the product
    // has been renamed.
    name: 'description',
    label: 'Description',
    type: 'LONG_TEXT',
    isSearchable: true,
  },
  lookupRelation('assetTypeId', 'Asset type', 'asset-types'),
  // Stamped from the customer when the line is added, then editable: the level
  // is what the unit price was read at.
  lookupRelation('priceLevelId', 'Price level', 'price-levels', 'RESTRICT'),
  // Left empty, both are the product's: the price read through the contract
  // and the level, the unit it is sold in (modules/sales/lineRules.ts). A line
  // nothing can price is refused there, so neither is ever stored empty.
  {
    name: 'unitPrice',
    label: 'Unit price',
    type: 'CURRENCY',
  },
  {
    name: 'uom',
    label: 'UOM',
    type: 'SELECT',
    options: uomOptions,
  },
  ...(options.hasQuantity
    ? ([
        {
          name: 'quantity',
          label: 'Quantity',
          type: 'NUMBER',
          isNullable: false,
          defaultValue: 1,
        },
        {
          name: 'amount',
          label: 'Amount',
          type: 'CURRENCY',
          isReadOnly: true,
        },
      ] satisfies SeedField[])
    : []),
  ...auditFields,
];

/**
 * The child object a document's lines live in.
 *
 * A contract line has no quantity or amount — a contract prices what a customer
 * may be charged for, it does not order any of it. The other three do.
 */
export const documentLineObject = ({
  tableName,
  nameSingular,
  namePlural,
  labelSingular,
  labelPlural,
  parentObjectName,
  parentLabel,
  recordNumberPattern,
  hasQuantity = true,
}: {
  tableName: string;
  nameSingular: string;
  namePlural: string;
  labelSingular: string;
  labelPlural: string;
  parentObjectName: string;
  parentLabel: string;
  recordNumberPattern: string;
  hasQuantity?: boolean;
}): SeedObject => ({
  tableName,
  nameSingular,
  namePlural,
  labelSingular,
  labelPlural,
  icon: 'Table',
  // Reached through the document it belongs to.
  showInMenu: false,
  labelIdentifierFieldName: 'description',
  recordNumberPattern,
  fields: lineFields(parentObjectName, parentLabel, { hasQuantity }),
  defaultColumns: [
    'position',
    'productId',
    'description',
    'assetTypeId',
    'priceLevelId',
    'unitPrice',
    ...(hasQuantity ? ['quantity'] : []),
    'uom',
    ...(hasQuantity ? ['amount'] : []),
  ],
});
