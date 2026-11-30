import {
  documentLineObject,
  documentPartyFields,
  documentPeriodFields,
  documentTotalFields,
} from './documentFields';
import type { SeedObject } from './fields';
import { auditFields, idField, recordNumberField } from './fields';

/**
 * The quotation — a priced offer, and the document an invoice is usually made
 * from.
 *
 * Observed 2026-09-26 at /v1/quotation: 1,283 quotes, of which 813 already
 * invoiced. `invoiced` is therefore a status the document reaches rather than a
 * flag: the legacy engine has a `convert-invoice` action that raises the
 * invoice and moves the quote. The action is not implemented here — what it
 * copies, and whether it can be run twice, was not observable.
 */
export const quotationObjects: SeedObject[] = [
  {
    tableName: 'quotation',
    nameSingular: 'quotation',
    namePlural: 'quotations',
    labelSingular: 'Quotation',
    labelPlural: 'Quotations',
    icon: 'FileText',
    menuParent: 'Sales',
    labelIdentifierFieldName: 'description',
    // Mirrors the live numbering: TP-QT01364.
    recordNumberPattern: 'TP-QT{seq:5}',
    fields: [
      idField,
      recordNumberField('Quote no.'),
      {
        name: 'status',
        label: 'Status',
        type: 'SELECT',
        isNullable: false,
        defaultValue: 'open',
        options: [
          { value: 'open', label: 'Open', tone: 'pending' },
          { value: 'approved', label: 'Approved', tone: 'active' },
          { value: 'invoiced', label: 'Invoiced', tone: 'done' },
          { value: 'canceled', label: 'Canceled', tone: 'archived' },
        ],
      },
      { name: 'quoteDate', label: 'Quote date', type: 'DATE' },
      ...documentPartyFields,
      {
        // note: the legacy field is a picker over the user table. Until users
        // are in the object catalogue this is the name as shown on the list
        // screen — the same compromise `jobForm.technician` makes.
        name: 'salesPerson',
        label: 'Sales person',
        type: 'TEXT',
        isSearchable: true,
      },
      {
        name: 'description',
        label: 'Quote description',
        type: 'LONG_TEXT',
        isSearchable: true,
      },
      ...documentPeriodFields(),
      ...documentTotalFields,
      ...auditFields,
    ],
    defaultColumns: [
      'status',
      'quoteDate',
      'salesPerson',
      'customerId',
      'recordNumber',
      'description',
      'total',
    ],
    views: [
      { name: 'Open', status: ['open'], isDefault: true },
      { name: 'Approved', status: ['approved'] },
      { name: 'Invoiced', status: ['invoiced'] },
      { name: 'Canceled', status: ['canceled'] },
      { name: 'All quotations' },
    ],
  },
  documentLineObject({
    tableName: 'quotation_line',
    nameSingular: 'quotation-line',
    namePlural: 'quotation-lines',
    labelSingular: 'Quotation line',
    labelPlural: 'Quotation lines',
    parentObjectName: 'quotations',
    parentLabel: 'Quotation',
    recordNumberPattern: 'TP-QTL{seq:6}',
  }),
];
