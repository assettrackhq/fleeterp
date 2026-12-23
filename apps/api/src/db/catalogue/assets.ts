import type { SeedObject } from './fields';
import {
  auditFields,
  customerRelation,
  idField,
  lookupRelation,
  recordNumberField,
} from './fields';

/** The tracked device in the field — the object the rest of the system is about. */
export const assetObjects: SeedObject[] = [
  {
    tableName: 'asset',
    nameSingular: 'asset',
    namePlural: 'assets',
    labelSingular: 'Asset',
    labelPlural: 'Assets',
    icon: 'Truck',
    // What the customer calls the thing the device is fitted to. An asset is
    // discussed as "BHI 830", never as its primary key.
    labelIdentifierFieldName: 'vehicleRefName',
    recordNumberPattern: 'TP-A{seq:6}',
    fields: [
      idField,
      recordNumberField('Asset no.'),
      customerRelation(),
      lookupRelation(
        'customerDivisionId',
        'Sub company / division',
        'customer-divisions',
        'SET_NULL',
        ['customerId', 'customerId'],
      ),
      {
        name: 'vehicleRefName',
        label: 'Vehicle / ref name',
        type: 'TEXT',
        isSearchable: true,
      },
      { name: 'installedAt', label: 'Install date', type: 'DATE' },
      { name: 'vehiclePosition', label: 'Position in vehicle', type: 'TEXT' },
      { name: 'lastServiceAt', label: 'Last service', type: 'DATE' },
      {
        ...lookupRelation(
          'assetNameId',
          'Asset name',
          'asset-names',
          'RESTRICT',
        ),
        isNullable: false,
      },
      {
        ...lookupRelation(
          'assetTypeId',
          'Asset type',
          'asset-types',
          'RESTRICT',
        ),
        isNullable: false,
      },
      lookupRelation('assetLocationId', 'Asset location', 'asset-locations'),
      {
        name: 'serialNumber',
        label: 'Asset serial',
        type: 'TEXT',
        isSearchable: true,
      },
      {
        name: 'imei',
        label: 'Asset IMEI',
        type: 'IMEI',
        isSearchable: true,
      },
      {
        name: 'simCardIccid',
        label: 'SIM card ICCID',
        type: 'TEXT',
        isSearchable: true,
      },
      { name: 'mobileNo', label: 'Mobile no.', type: 'MSISDN' },
      lookupRelation('simProviderId', 'SIM provider', 'sim-card-providers'),
      {
        name: 'status',
        label: 'Status',
        type: 'SELECT',
        isNullable: false,
        defaultValue: 'active',
        options: [
          { value: 'active', label: 'Active', tone: 'active' },
          { value: 'nonactive', label: 'Nonactive', tone: 'inactive' },
          { value: 'idle', label: 'Idle', tone: 'pending' },
          { value: 'damage', label: 'Damage', tone: 'danger' },
          { value: 'lost', label: 'Lost', tone: 'danger' },
          { value: 'disposed', label: 'Disposed', tone: 'archived' },
        ],
      },
      { name: 'notes', label: 'Notes', type: 'LONG_TEXT' },
      // The EAV case: per-asset-type properties, described by metadata rows and
      // stored in one JSONB column. See stack/04-data-and-metadata.md.
      { name: 'properties', label: 'Properties', type: 'JSON' },
      ...auditFields,
    ],
    defaultColumns: [
      'status',
      'recordNumber',
      'customerId',
      'customerDivisionId',
      'vehicleRefName',
      'installedAt',
      'vehiclePosition',
      'lastServiceAt',
      'assetNameId',
      'serialNumber',
      'imei',
      'simCardIccid',
      'mobileNo',
      'simProviderId',
      'assetTypeId',
      'assetLocationId',
    ],
    views: [
      { name: 'Active', status: ['active'], isDefault: true },
      { name: 'Nonactive', status: ['nonactive'] },
      { name: 'Idle', status: ['idle'] },
      { name: 'Damage', status: ['damage'] },
      { name: 'Lost', status: ['lost'] },
      { name: 'Disposed', status: ['disposed'] },
      { name: 'All assets' },
    ],
  },
];
