import {
  documentLineObject,
  documentPartyFields,
  documentPeriodFields,
  documentTotalFields,
} from './documentFields';
import type { SeedObject } from './fields';
import {
  auditFields,
  idField,
  lookupRelation,
  recordNumberField,
} from './fields';
import { intervalOptions } from './options';

/**
 * The recurring charge — what raises most of the invoices in the system.
 *
 * The legacy menu shows three of these (Customer Subs., Reseller Subs., Sub
 * Company Subs., observed 2026-09-26) with identical columns, identical forms
 * and one shared number sequence: TP-SUB000482 is a sub company's and
 * TP-SUB000495 a customer's. They are one table there and one object here; who
 * is billed is `party`, and the three menu entries are three saved views.
 *
 * `nextRunAt` is the field the whole module turns on, and the legacy form warns
 * about it in prose: reactivating a subscription without moving the next run
 * date forward bills the customer for every period it was asleep. What the run
 * actually writes — one invoice per subscription, or one per customer per
 * period — was not observable.
 */
export const subscriptionObjects: SeedObject[] = [
  {
    tableName: 'subscription',
    nameSingular: 'subscription',
    namePlural: 'subscriptions',
    labelSingular: 'Subscription',
    labelPlural: 'Subscriptions',
    icon: 'Repeat',
    menuParent: 'Sales',
    labelIdentifierFieldName: 'name',
    // Mirrors the live numbering: TP-SUB000495.
    recordNumberPattern: 'TP-SUB{seq:6}',
    fields: [
      idField,
      recordNumberField('Subscription no.'),
      {
        name: 'status',
        label: 'Status',
        type: 'SELECT',
        isNullable: false,
        defaultValue: 'active',
        options: [
          { value: 'active', label: 'Active', tone: 'active' },
          { value: 'nonactive', label: 'Nonactive', tone: 'inactive' },
        ],
      },
      {
        // The three legacy modules, as one field. A reseller subscription bills
        // the reseller; a sub company one bills a division of the customer.
        name: 'party',
        label: 'Billed to',
        type: 'SELECT',
        isNullable: false,
        defaultValue: 'customer',
        options: [
          { value: 'customer', label: 'Customer', tone: 'neutral' },
          { value: 'reseller', label: 'Reseller', tone: 'neutral' },
          { value: 'sub_company', label: 'Sub company', tone: 'neutral' },
        ],
      },
      {
        name: 'name',
        label: 'Subscription name',
        type: 'TEXT',
        isNullable: false,
        isSearchable: true,
      },
      ...documentPartyFields,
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
      // The legacy form shows the customer's active contract beside the lines.
      lookupRelation('contractId', 'Contract', 'contracts', 'SET_NULL', [
        'customerId',
        'customerId',
      ]),
      {
        name: 'interval',
        label: 'Interval',
        type: 'SELECT',
        isNullable: false,
        defaultValue: 'monthly',
        options: intervalOptions,
      },
      {
        name: 'lastRunAt',
        label: 'Last run',
        type: 'DATE',
        // Written by the run, not by a person: an editable "last run" is a
        // second version of what the invoices already say.
        isReadOnly: true,
      },
      { name: 'nextRunAt', label: 'Next run', type: 'DATE', isNullable: false },
      {
        name: 'billingDay',
        label: 'Billing day',
        type: 'NUMBER',
        // Follows "Next run": set that, and this is the day it falls on.
        isReadOnly: true,
      },
      {
        name: 'description',
        label: 'Description',
        type: 'LONG_TEXT',
        isSearchable: true,
      },
      ...documentPeriodFields({ isReadOnly: true }),
      ...documentTotalFields,
      ...auditFields,
    ],
    defaultColumns: [
      'status',
      'recordNumber',
      'customerId',
      'name',
      'description',
      'interval',
      'lastRunAt',
      'nextRunAt',
      'total',
    ],
    views: [
      {
        name: 'Customer subs.',
        filter: {
          fieldName: 'party',
          operator: 'isAnyOf',
          value: ['customer'],
        },
        isDefault: true,
      },
      {
        name: 'Reseller subs.',
        filter: {
          fieldName: 'party',
          operator: 'isAnyOf',
          value: ['reseller'],
        },
      },
      {
        name: 'Sub company subs.',
        filter: {
          fieldName: 'party',
          operator: 'isAnyOf',
          value: ['sub_company'],
        },
      },
      { name: 'Active', status: ['active'] },
      { name: 'Nonactive', status: ['nonactive'] },
      { name: 'All subscriptions' },
    ],
  },
  documentLineObject({
    tableName: 'subscription_line',
    nameSingular: 'subscription-line',
    namePlural: 'subscription-lines',
    labelSingular: 'Subscription line',
    labelPlural: 'Subscription lines',
    parentObjectName: 'subscriptions',
    parentLabel: 'Subscription',
    recordNumberPattern: 'TP-SUBL{seq:6}',
  }),
];
