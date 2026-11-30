import type { SeedObject } from './fields';
import {
  auditFields,
  customerRelation,
  idField,
  lookupNameField,
  lookupRelation,
  recordNumberField,
} from './fields';

/** The lookup lists the operational records point at. */
export const masterDataObjects: SeedObject[] = [
  // ---------------------------------------------------------------------
  // Master data. The catalogues the records above point at — each one a real
  // object with a table, a record number, a list screen and an API, not a
  // string typed into a form twice.
  // ---------------------------------------------------------------------
  {
    tableName: 'asset_name',
    nameSingular: 'asset-name',
    namePlural: 'asset-names',
    labelSingular: 'Asset name',
    labelPlural: 'Asset names',
    icon: 'Cpu',
    menuGroup: 'masterData',
    labelIdentifierFieldName: 'name',
    recordNumberPattern: 'TP-AN{seq:5}',
    fields: [
      idField,
      recordNumberField('Asset name no.'),
      lookupNameField,
      { name: 'notes', label: 'Notes', type: 'LONG_TEXT' },
      ...auditFields,
    ],
    defaultColumns: ['recordNumber', 'name', 'notes'],
  },
  {
    tableName: 'asset_location',
    nameSingular: 'asset-location',
    namePlural: 'asset-locations',
    labelSingular: 'Asset location',
    labelPlural: 'Asset locations',
    icon: 'MapPin',
    menuGroup: 'masterData',
    labelIdentifierFieldName: 'name',
    recordNumberPattern: 'TP-AL{seq:5}',
    fields: [
      idField,
      recordNumberField('Location no.'),
      lookupNameField,
      { name: 'notes', label: 'Notes', type: 'LONG_TEXT' },
      ...auditFields,
    ],
    defaultColumns: ['recordNumber', 'name', 'notes'],
  },
  {
    tableName: 'customer_division',
    nameSingular: 'customer-division',
    namePlural: 'customer-divisions',
    labelSingular: 'Division',
    labelPlural: 'Divisions',
    icon: 'Network',
    menuGroup: 'masterData',
    labelIdentifierFieldName: 'name',
    // The legacy divisions carry no number of their own — they are numbered
    // here because every record in this system is.
    recordNumberPattern: 'TP-CD{seq:5}',
    // A division belongs to one customer, so it is reached from that customer.
    showInMenu: false,
    fields: [
      idField,
      recordNumberField('Division no.'),
      customerRelation(),
      lookupNameField,
      { name: 'notes', label: 'Notes', type: 'LONG_TEXT' },
      ...auditFields,
    ],
    defaultColumns: ['recordNumber', 'name', 'customerId', 'notes'],
  },
  {
    tableName: 'sim_card_provider',
    nameSingular: 'sim-card-provider',
    namePlural: 'sim-card-providers',
    labelSingular: 'SIM provider',
    labelPlural: 'SIM providers',
    icon: 'RadioTower',
    menuGroup: 'masterData',
    labelIdentifierFieldName: 'name',
    recordNumberPattern: 'TP-SP{seq:5}',
    fields: [
      idField,
      recordNumberField('Provider no.'),
      lookupNameField,
      { name: 'contactName', label: 'Contact name', type: 'TEXT' },
      { name: 'contactNo', label: 'Contact no.', type: 'PHONE' },
      {
        name: 'contactEmail',
        label: 'Contact email',
        type: 'EMAIL',
        isSearchable: true,
      },
      { name: 'activationEmail', label: 'Activation email', type: 'EMAIL' },
      // note: a JSON array of addresses. A first-class list-of-emails field
      // type would render and validate these properly; that is an addition to
      // the field-type registry, not a change to this row.
      { name: 'activationCcEmails', label: 'Activation CC', type: 'JSON' },
      { name: 'deactivationEmail', label: 'Deactivation email', type: 'EMAIL' },
      { name: 'deactivationCcEmails', label: 'Deactivation CC', type: 'JSON' },
      ...auditFields,
    ],
    defaultColumns: [
      'recordNumber',
      'name',
      'contactName',
      'contactNo',
      'contactEmail',
      'activationEmail',
      'deactivationEmail',
    ],
  },
  {
    tableName: 'sim_card_type',
    nameSingular: 'sim-card-type',
    namePlural: 'sim-card-types',
    labelSingular: 'SIM type',
    labelPlural: 'SIM types',
    icon: 'Tags',
    menuGroup: 'masterData',
    labelIdentifierFieldName: 'name',
    recordNumberPattern: 'TP-ST{seq:5}',
    fields: [
      idField,
      recordNumberField('Type no.'),
      lookupNameField,
      lookupRelation(
        'providerId',
        'Provider',
        'sim-card-providers',
        'RESTRICT',
      ),
      { name: 'price', label: 'Price', type: 'CURRENCY' },
      ...auditFields,
    ],
    defaultColumns: ['recordNumber', 'name', 'providerId', 'price'],
  },
  {
    tableName: 'price_level',
    nameSingular: 'price-level',
    namePlural: 'price-levels',
    labelSingular: 'Price level',
    labelPlural: 'Price levels',
    icon: 'Layers',
    menuGroup: 'masterData',
    labelIdentifierFieldName: 'name',
    recordNumberPattern: 'TP-LV{seq:5}',
    fields: [
      idField,
      recordNumberField('Level no.'),
      lookupNameField,
      {
        // The level a customer without one pays, at the product's own price.
        // note: set once, with the workspace. Moving it reprices every
        // customer on either level and has to move the product prices with
        // it, which is a procedure rather than an edit.
        name: 'isDefault',
        label: 'Default',
        type: 'BOOLEAN',
        isNullable: false,
        isReadOnly: true,
      },
      { name: 'notes', label: 'Notes', type: 'LONG_TEXT' },
      ...auditFields,
    ],
    defaultColumns: ['recordNumber', 'name', 'isDefault', 'notes'],
  },
  {
    tableName: 'asset_type',
    nameSingular: 'asset-type',
    namePlural: 'asset-types',
    labelSingular: 'Asset type',
    labelPlural: 'Asset types',
    icon: 'Boxes',
    menuGroup: 'masterData',
    labelIdentifierFieldName: 'name',
    recordNumberPattern: 'TP-AT{seq:5}',
    fields: [
      idField,
      recordNumberField('Type no.'),
      lookupNameField,
      { name: 'notes', label: 'Notes', type: 'LONG_TEXT' },
      ...auditFields,
    ],
    defaultColumns: ['recordNumber', 'name', 'notes'],
  },
  {
    tableName: 'task_type',
    nameSingular: 'task-type',
    namePlural: 'task-types',
    labelSingular: 'Task type',
    labelPlural: 'Task types',
    icon: 'Wrench',
    menuGroup: 'masterData',
    labelIdentifierFieldName: 'name',
    // The live numbering was not visible.
    recordNumberPattern: 'TP-TT{seq:5}',
    fields: [
      idField,
      recordNumberField('Task type no.'),
      lookupNameField,
      {
        name: 'formPrefix',
        label: 'Form no. prefix',
        type: 'TEXT',
        isNullable: false,
      },
      {
        name: 'withAsset',
        label: 'With asset',
        type: 'BOOLEAN',
        isNullable: false,
        defaultValue: true,
      },
      {
        // What completing a job form of this type does to its asset.
        name: 'assetAction',
        label: 'On completion',
        type: 'SELECT',
        isNullable: false,
        defaultValue: 'none',
        options: [
          { value: 'install', label: 'Install the new asset', tone: 'neutral' },
          { value: 'service', label: 'Record a service', tone: 'neutral' },
          { value: 'remove', label: 'Remove the old asset', tone: 'neutral' },
          {
            value: 'transfer',
            label: 'Move the old asset to this vehicle',
            tone: 'neutral',
          },
          {
            value: 'reinstall',
            label: 'Reinstall the old asset',
            tone: 'neutral',
          },
          { value: 'none', label: 'Nothing', tone: 'neutral' },
        ],
      },
      // The service product an invoice raised from a completed form bills.
      lookupRelation('billedAsProductId', 'Billed as', 'products'),
      { name: 'notes', label: 'Notes', type: 'LONG_TEXT' },
      ...auditFields,
    ],
    defaultColumns: [
      'recordNumber',
      'name',
      'formPrefix',
      'withAsset',
      'assetAction',
      'billedAsProductId',
    ],
  },
];
