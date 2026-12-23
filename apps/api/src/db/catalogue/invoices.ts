import {
  documentLineObject,
  documentPartyFields,
  documentPeriodFields,
  documentTotalFields,
} from './documentFields';
import type { SeedObject } from './fields';
import { auditFields, idField, recordNumberField } from './fields';

/**
 * The invoice — the document the money is actually asked for with.
 *
 * Observed 2026-09-26 at /v1/invoice: 1,741 invoices, 1,226 posted and 364
 * paid. The five statuses are two different things stacked in one column —
 * `unposted → pending → posted` is a bookkeeping lifecycle, `paid` is a fact
 * about a bank account — and the legacy system puts both in one tab bar. They
 * are kept as one field here for the same reason the numbers are kept: it is
 * what the business reads. Every transition between them is an action rather
 * than an edit, which is why the field is read-only.
 *
 * `jobFormId` is the link the legacy create form offers next to the customer:
 * an invoice can be raised straight off a completed job. `quotationId` and
 * `subscriptionId` are written by the two actions that raise invoices, so each
 * one can be read back from the document it came from.
 */
export const invoiceObjects: SeedObject[] = [
  {
    tableName: 'invoice',
    nameSingular: 'invoice',
    namePlural: 'invoices',
    labelSingular: 'Invoice',
    labelPlural: 'Invoices',
    icon: 'ReceiptText',
    menuParent: 'Sales',
    labelIdentifierFieldName: 'name',
    // Mirrors the live numbering: TP-INV001881.
    recordNumberPattern: 'TP-INV{seq:6}',
    fields: [
      idField,
      recordNumberField('Invoice no.'),
      {
        name: 'status',
        label: 'Status',
        type: 'SELECT',
        isNullable: false,
        // Posting is an action, not an edit — the same rule the SIM batches
        // follow.
        isReadOnly: true,
        defaultValue: 'unposted',
        options: [
          { value: 'unposted', label: 'Unposted', tone: 'pending' },
          { value: 'pending', label: 'Pending', tone: 'progress' },
          { value: 'posted', label: 'Posted', tone: 'done' },
          { value: 'paid', label: 'Paid', tone: 'active' },
          { value: 'canceled', label: 'Canceled', tone: 'archived' },
        ],
      },
      { name: 'invoiceDate', label: 'Invoice date', type: 'DATE' },
      {
        name: 'dueDate',
        label: 'Due date',
        type: 'DATE',
        // Invoice date plus the customer's payment term, which is why the
        // customer carries one.
        isReadOnly: true,
      },
      ...documentPartyFields,
      {
        name: 'name',
        label: 'Invoice name',
        type: 'TEXT',
        isSearchable: true,
      },
      { name: 'poNumber', label: 'PO no.', type: 'TEXT', isSearchable: true },
      {
        name: 'jobFormId',
        label: 'Job form',
        type: 'RELATION_TO_ONE',
        relation: {
          targetObjectName: 'job-forms',
          targetFieldName: 'id',
          onDelete: 'SET_NULL',
          scope: {
            sourceFieldName: 'customerId',
            targetFieldName: 'customerId',
          },
        },
      },
      {
        name: 'quotationId',
        label: 'From quotation',
        type: 'RELATION_TO_ONE',
        // Written by `sales.convertQuotation`, never chosen: an invoice that
        // could be pointed at any quote is a second, editable answer to the
        // question the conversion already answered.
        isReadOnly: true,
        relation: {
          targetObjectName: 'quotations',
          targetFieldName: 'id',
          onDelete: 'SET_NULL',
        },
      },
      {
        name: 'subscriptionId',
        label: 'From subscription',
        type: 'RELATION_TO_ONE',
        isReadOnly: true,
        relation: {
          targetObjectName: 'subscriptions',
          targetFieldName: 'id',
          onDelete: 'SET_NULL',
        },
      },
      {
        name: 'description',
        label: 'Invoice description',
        type: 'LONG_TEXT',
        isSearchable: true,
      },
      ...documentPeriodFields(),
      ...documentTotalFields,
      // What the payments and posted credit notes add up to, from the posting
      // on — never typed (modules/sales/invoiceBalance.ts).
      {
        name: 'amountPaid',
        label: 'Amount paid',
        type: 'CURRENCY',
        isReadOnly: true,
      },
      {
        name: 'amountCredited',
        label: 'Amount credited',
        type: 'CURRENCY',
        isReadOnly: true,
      },
      {
        name: 'balanceDue',
        label: 'Balance due',
        type: 'CURRENCY',
        isReadOnly: true,
      },
      {
        name: 'paymentReminders',
        label: 'Payment reminders queued',
        type: 'JSON',
        isSystem: true,
        isReadOnly: true,
      },
      {
        name: 'postedAt',
        label: 'Posted',
        type: 'DATE_TIME',
        isReadOnly: true,
      },
      { name: 'paidAt', label: 'Paid', type: 'DATE_TIME', isReadOnly: true },
      ...auditFields,
    ],
    defaultColumns: [
      'status',
      'invoiceDate',
      'dueDate',
      'customerId',
      'recordNumber',
      'poNumber',
      'name',
      'description',
      'total',
      'balanceDue',
    ],
    views: [
      { name: 'Unposted', status: ['unposted'], isDefault: true },
      { name: 'Pending', status: ['pending'] },
      { name: 'Posted', status: ['posted'] },
      { name: 'Paid', status: ['paid'] },
      { name: 'Canceled', status: ['canceled'] },
      { name: 'All invoices' },
    ],
  },
  documentLineObject({
    tableName: 'invoice_line',
    nameSingular: 'invoice-line',
    namePlural: 'invoice-lines',
    labelSingular: 'Invoice line',
    labelPlural: 'Invoice lines',
    parentObjectName: 'invoices',
    parentLabel: 'Invoice',
    recordNumberPattern: 'TP-INVL{seq:6}',
  }),
];
