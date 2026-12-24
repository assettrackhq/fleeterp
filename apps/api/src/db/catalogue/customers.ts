import type { SeedObject } from './fields';
import {
  auditFields,
  customerRelation,
  idField,
  lookupRelation,
  recordNumberField,
} from './fields';

/** The customer and the people at it. */
export const customerObjects: SeedObject[] = [
  {
    tableName: 'customer',
    nameSingular: 'customer',
    namePlural: 'customers',
    labelSingular: 'Customer',
    labelPlural: 'Customers',
    icon: 'BuildingComplex',
    labelIdentifierFieldName: 'businessName',
    // Mirrors the live numbering: TP-C000377.
    recordNumberPattern: 'TP-C{seq:6}',
    fields: [
      idField,
      recordNumberField('Customer no.'),
      { name: 'externalRef', label: 'Reference code', type: 'TEXT' },
      {
        name: 'businessName',
        label: 'Business name',
        type: 'TEXT',
        isNullable: false,
        isSearchable: true,
      },
      {
        name: 'firstName',
        label: 'First name',
        type: 'TEXT',
        isSearchable: true,
      },
      {
        name: 'lastName',
        label: 'Last name',
        type: 'TEXT',
        isSearchable: true,
      },
      {
        name: 'status',
        label: 'Status',
        type: 'SELECT',
        isNullable: false,
        defaultValue: 'potential',
        options: [
          { value: 'potential', label: 'Potential', tone: 'pending' },
          { value: 'active', label: 'Active', tone: 'active' },
          { value: 'nonactive', label: 'Nonactive', tone: 'inactive' },
        ],
      },
      { name: 'email', label: 'Email', type: 'EMAIL', isSearchable: true },
      { name: 'phone', label: 'Phone', type: 'PHONE', isSearchable: true },
      {
        name: 'resellerId',
        label: 'Reseller',
        type: 'RELATION_TO_ONE',
        relation: {
          targetObjectName: 'customers',
          targetFieldName: 'id',
          onDelete: 'SET_NULL',
        },
      },
      {
        name: 'isReseller',
        label: 'Is a reseller',
        type: 'SELECT',
        isNullable: false,
        defaultValue: 'no',
        options: [
          { value: 'no', label: 'No', tone: 'neutral' },
          { value: 'yes', label: 'Yes', tone: 'progress' },
        ],
      },
      { name: 'address', label: 'Address', type: 'TEXT', isSearchable: true },
      { name: 'address2', label: 'Address line 2', type: 'TEXT' },
      { name: 'city', label: 'City', type: 'TEXT' },
      { name: 'state', label: 'State / country', type: 'TEXT' },
      { name: 'zip', label: 'Zip / postal code', type: 'TEXT' },
      {
        name: 'referredBy',
        label: 'Referred by',
        type: 'SELECT',
        isNullable: false,
        defaultValue: 'none',
        options: [
          { value: 'none', label: 'None', tone: 'neutral' },
          { value: 'customer', label: 'Customer', tone: 'neutral' },
          { value: 'friend', label: 'Friend', tone: 'neutral' },
          { value: 'google', label: 'Google', tone: 'neutral' },
          { value: 'other', label: 'Other', tone: 'neutral' },
          { value: 'sign', label: 'Sign', tone: 'neutral' },
        ],
      },
      // Empty on a new customer until the create stamps the default level.
      lookupRelation('priceLevelId', 'Price level', 'price-levels', 'RESTRICT'),
      {
        name: 'paymentTerm',
        label: 'Payment term (days)',
        type: 'NUMBER',
        isNullable: false,
        // 26 days is the house default in the live system.
        defaultValue: 26,
      },
      {
        name: 'paymentRemindersEnabled',
        label: 'Payment reminders',
        type: 'BOOLEAN',
        isNullable: false,
        defaultValue: true,
      },
      {
        name: 'gst',
        label: 'Taxable',
        type: 'BOOLEAN',
        isNullable: false,
        defaultValue: true,
      },
      { name: 'taxNumber', label: 'Tax number', type: 'TEXT' },
      { name: 'notes', label: 'Notes', type: 'LONG_TEXT' },
      ...auditFields,
    ],
    // The legacy list screen's columns, in its order.
    defaultColumns: [
      'status',
      'recordNumber',
      'businessName',
      'firstName',
      'lastName',
      'email',
      'resellerId',
      'address',
      'phone',
    ],
    views: [
      { name: 'Potential', status: ['potential'] },
      { name: 'Active', status: ['active'], isDefault: true },
      { name: 'Nonactive', status: ['nonactive'] },
      // The legacy Resellers screen is this list filtered: a reseller is a
      // customer row, which is why both screens show TP-C numbers and the same
      // columns. One saved view, not a second object over the same table.
      {
        name: 'Resellers',
        // `isAnyOf`, not `is`: a SELECT field only takes the enumerable
        // operators, and the list screen would offer nothing else.
        filter: {
          fieldName: 'isReseller',
          operator: 'isAnyOf',
          value: ['yes'],
        },
      },
      { name: 'All customers' },
    ],
  },
  {
    tableName: 'customer_contact',
    nameSingular: 'customer-contact',
    namePlural: 'customer-contacts',
    labelSingular: 'Contact',
    labelPlural: 'Contacts',
    icon: 'Contact',
    labelIdentifierFieldName: 'name',
    recordNumberPattern: 'TP-CC{seq:6}',
    // Reached from the customer it belongs to.
    showInMenu: false,
    fields: [
      idField,
      recordNumberField('Contact no.'),
      customerRelation(),
      {
        name: 'name',
        label: 'Name',
        type: 'TEXT',
        isNullable: false,
        isSearchable: true,
      },
      { name: 'position', label: 'Position', type: 'TEXT' },
      { name: 'phone', label: 'Number', type: 'PHONE', isSearchable: true },
      { name: 'extension', label: 'Ext', type: 'TEXT' },
      { name: 'email', label: 'Email', type: 'EMAIL', isSearchable: true },
      ...auditFields,
    ],
    defaultColumns: [
      'name',
      'position',
      'phone',
      'extension',
      'email',
      'customerId',
    ],
  },
];
