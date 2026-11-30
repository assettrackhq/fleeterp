import {
  documentLineObject,
  documentPartyFields,
  documentPeriodFields,
} from './documentFields';
import type { SeedObject } from './fields';
import { auditFields, idField, recordNumberField } from './fields';

/**
 * The contract — what a customer has agreed may be charged, and at what rate.
 *
 * Observed 2026-09-26 at /v1/contract: 25 contracts, 23 of them active, with
 * end dates 45 years out. Its lines carry no quantity and no amount: a contract
 * is a rate card, not an order. A subscription raised for the customer shows
 * "Customer's Active Contract" beside it, which is the only place the two meet
 * — what the contract *does* to the subscription's pricing was not
 * observable.
 */
export const contractObjects: SeedObject[] = [
  {
    tableName: 'contract',
    nameSingular: 'contract',
    namePlural: 'contracts',
    labelSingular: 'Contract',
    labelPlural: 'Contracts',
    icon: 'Handshake',
    menuParent: 'Sales',
    labelIdentifierFieldName: 'name',
    // Mirrors the live numbering: TP-CT00025.
    recordNumberPattern: 'TP-CT{seq:5}',
    fields: [
      idField,
      recordNumberField('Contract no.'),
      {
        name: 'status',
        label: 'Status',
        type: 'SELECT',
        isNullable: false,
        defaultValue: 'new',
        options: [
          { value: 'new', label: 'New', tone: 'pending' },
          { value: 'active', label: 'Active', tone: 'active' },
          { value: 'pending', label: 'Pending', tone: 'progress' },
          { value: 'expired', label: 'Expired', tone: 'inactive' },
          { value: 'canceled', label: 'Canceled', tone: 'archived' },
        ],
      },
      {
        name: 'name',
        label: 'Contract name',
        type: 'TEXT',
        isNullable: false,
        isSearchable: true,
      },
      ...documentPartyFields,
      { name: 'startDate', label: 'Start date', type: 'DATE' },
      { name: 'endDate', label: 'End date', type: 'DATE' },
      {
        name: 'contractReference',
        label: 'Contract ref.',
        type: 'TEXT',
        isSearchable: true,
      },
      {
        name: 'description',
        label: 'Contract description',
        type: 'LONG_TEXT',
        isSearchable: true,
      },
      ...documentPeriodFields(),
      // The legacy form takes up to five; the limit is a form rule, not a
      // storage one, so it is not encoded here.
      { name: 'attachments', label: 'Attachments', type: 'FILES' },
      ...auditFields,
    ],
    defaultColumns: [
      'status',
      'name',
      'customerId',
      'startDate',
      'endDate',
      'contractReference',
      'recordNumber',
      'description',
    ],
    views: [
      { name: 'New', status: ['new'] },
      { name: 'Active', status: ['active'], isDefault: true },
      { name: 'Pending', status: ['pending'] },
      { name: 'Expired', status: ['expired'] },
      { name: 'Canceled', status: ['canceled'] },
      { name: 'All contracts' },
    ],
  },
  documentLineObject({
    tableName: 'contract_line',
    nameSingular: 'contract-line',
    namePlural: 'contract-lines',
    labelSingular: 'Contract line',
    labelPlural: 'Contract lines',
    parentObjectName: 'contracts',
    parentLabel: 'Contract',
    recordNumberPattern: 'TP-CTL{seq:6}',
    hasQuantity: false,
  }),
];
