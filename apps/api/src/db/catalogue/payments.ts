import { documentPartyFields } from './documentFields';
import type { SeedObject } from './fields';
import { auditFields, idField, recordNumberField } from './fields';

/**
 * Money received against a posted invoice (decided, not observed:
 * the legacy system shows only a Paid tab).
 *
 * Left empty, the date is today and the amount is what the invoice still owes
 * — which is what "Mark paid" writes. The customer is the invoice's.
 */
export const paymentObjects: SeedObject[] = [
  {
    tableName: 'payment',
    nameSingular: 'payment',
    namePlural: 'payments',
    labelSingular: 'Payment',
    labelPlural: 'Payments',
    icon: 'Banknote',
    menuParent: 'Sales',
    labelIdentifierFieldName: 'recordNumber',
    recordNumberPattern: 'TP-PAY{seq:6}',
    fields: [
      idField,
      recordNumberField('Payment no.'),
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
      ...documentPartyFields
        .filter((field) => field.name === 'customerId')
        .map((field) => ({ ...field, isReadOnly: true })),
      { name: 'paymentDate', label: 'Payment date', type: 'DATE' },
      { name: 'amount', label: 'Amount', type: 'CURRENCY' },
      {
        name: 'method',
        label: 'Method',
        type: 'SELECT',
        isNullable: false,
        defaultValue: 'bank_transfer',
        options: [
          { value: 'bank_transfer', label: 'Bank transfer', tone: 'neutral' },
          { value: 'cash', label: 'Cash', tone: 'neutral' },
          { value: 'cheque', label: 'Cheque', tone: 'neutral' },
          { value: 'card', label: 'Card', tone: 'neutral' },
          { value: 'other', label: 'Other', tone: 'neutral' },
        ],
      },
      {
        name: 'reference',
        label: 'Reference',
        type: 'TEXT',
        isSearchable: true,
      },
      { name: 'notes', label: 'Notes', type: 'LONG_TEXT' },
      ...auditFields,
    ],
    defaultColumns: [
      'paymentDate',
      'recordNumber',
      'customerId',
      'invoiceId',
      'method',
      'reference',
      'amount',
    ],
    views: [
      {
        name: 'All payments',
        isDefault: true,
        sorts: [{ fieldName: 'paymentDate', direction: 'desc' }],
      },
    ],
  },
];
