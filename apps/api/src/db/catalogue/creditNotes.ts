import {
  documentLineObject,
  documentPartyFields,
  documentTotalFields,
} from './documentFields';
import type { SeedObject } from './fields';
import { auditFields, idField, recordNumberField } from './fields';

/**
 * What takes back part or all of a posted invoice — the correction a frozen
 * invoice otherwise has no way to receive (decided, not observed:
 * no credit-note module appears in the legacy permission catalogue).
 *
 * Raised from the invoice with its lines copied; the lines are then trimmed to
 * what is actually taken back, and posting takes the total off the invoice's
 * balance. The customer and division are the invoice's.
 */
export const creditNoteObjects: SeedObject[] = [
  {
    tableName: 'credit_note',
    nameSingular: 'credit-note',
    namePlural: 'credit-notes',
    labelSingular: 'Credit note',
    labelPlural: 'Credit notes',
    icon: 'FileMinus',
    menuParent: 'Sales',
    labelIdentifierFieldName: 'recordNumber',
    recordNumberPattern: 'TP-CN{seq:6}',
    fields: [
      idField,
      recordNumberField('Credit note no.'),
      {
        name: 'status',
        label: 'Status',
        type: 'SELECT',
        isNullable: false,
        // Posting is an action, as it is on an invoice.
        isReadOnly: true,
        defaultValue: 'draft',
        options: [
          { value: 'draft', label: 'Draft', tone: 'pending' },
          { value: 'posted', label: 'Posted', tone: 'done' },
        ],
      },
      { name: 'creditDate', label: 'Credit date', type: 'DATE' },
      {
        name: 'invoiceId',
        label: 'Invoice',
        type: 'RELATION_TO_ONE',
        isNullable: false,
        relation: {
          targetObjectName: 'invoices',
          targetFieldName: 'id',
          onDelete: 'RESTRICT',
        },
      },
      ...documentPartyFields.map((field) => ({ ...field, isReadOnly: true })),
      {
        name: 'reason',
        label: 'Reason',
        type: 'LONG_TEXT',
        isSearchable: true,
      },
      ...documentTotalFields,
      {
        name: 'postedAt',
        label: 'Posted',
        type: 'DATE_TIME',
        isReadOnly: true,
      },
      ...auditFields,
    ],
    defaultColumns: [
      'status',
      'creditDate',
      'recordNumber',
      'customerId',
      'invoiceId',
      'reason',
      'total',
    ],
    views: [
      { name: 'Draft', status: ['draft'], isDefault: true },
      { name: 'Posted', status: ['posted'] },
      { name: 'All credit notes' },
    ],
  },
  documentLineObject({
    tableName: 'credit_note_line',
    nameSingular: 'credit-note-line',
    namePlural: 'credit-note-lines',
    labelSingular: 'Credit note line',
    labelPlural: 'Credit note lines',
    parentObjectName: 'credit-notes',
    parentLabel: 'Credit note',
    recordNumberPattern: 'TP-CNL{seq:6}',
  }),
];
