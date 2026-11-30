import type { SeedObject } from './fields';
import {
  auditFields,
  idField,
  lookupRelation,
  recordNumberField,
} from './fields';

/** The SIM and the three registers that move it: received, turned on, turned off. */
export const simCardObjects: SeedObject[] = [
  {
    tableName: 'sim_card',
    nameSingular: 'sim-card',
    namePlural: 'sim-cards',
    labelSingular: 'SIM card',
    labelPlural: 'SIM cards',
    icon: 'CreditCard',
    menuParent: 'SIM cards',
    labelIdentifierFieldName: 'serialNumber',
    recordNumberPattern: 'TP-SIM{seq:6}',
    fields: [
      idField,
      recordNumberField('Record no.'),
      {
        name: 'serialNumber',
        label: 'Serial no.',
        type: 'TEXT',
        isNullable: false,
        isSearchable: true,
      },
      // note: TEXT rather than IMEI. What the carrier — and the legacy system —
      // call the SIM's IMEI is a 19-digit ICCID, which the 15-digit IMEI check
      // would reject. The device IMEI on an asset is the real thing.
      { name: 'imei', label: 'IMEI', type: 'TEXT', isSearchable: true },
      { name: 'msisdn', label: 'Mobile no.', type: 'MSISDN' },
      lookupRelation('providerId', 'Provider', 'sim-card-providers'),
      lookupRelation('simTypeId', 'SIM type', 'sim-card-types', 'SET_NULL', [
        'providerId',
        'providerId',
      ]),
      { name: 'price', label: 'Price', type: 'CURRENCY' },
      {
        name: 'status',
        label: 'Status',
        type: 'SELECT',
        isNullable: false,
        defaultValue: 'blank',
        options: [
          { value: 'blank', label: 'Blank', tone: 'pending' },
          { value: 'active', label: 'Active', tone: 'active' },
          { value: 'deactivate', label: 'Deactivate', tone: 'inactive' },
        ],
      },
      { name: 'receivedAt', label: 'Received date', type: 'DATE' },
      { name: 'activatedAt', label: 'Activated date', type: 'DATE' },
      { name: 'deactivatedAt', label: 'Deactivated date', type: 'DATE' },
      {
        name: 'assetId',
        label: 'Fitted to',
        type: 'RELATION_TO_ONE',
        relation: {
          targetObjectName: 'assets',
          targetFieldName: 'id',
          onDelete: 'SET_NULL',
        },
      },
      {
        name: 'simCardReceiveId',
        label: 'Receive batch',
        type: 'RELATION_TO_ONE',
        // Set by posting the batch, not by hand: a SIM exists because a
        // purchase was posted, so pointing it at a different purchase would
        // rewrite where it came from.
        isReadOnly: true,
        relation: {
          targetObjectName: 'sim-card-receives',
          targetFieldName: 'id',
          onDelete: 'RESTRICT',
        },
      },
      lookupRelation(
        'simCardActivationId',
        'Activation batch',
        'sim-card-activations',
      ),
      lookupRelation(
        'simCardDeactivationId',
        'Deactivation batch',
        'sim-card-deactivations',
      ),
      { name: 'notes', label: 'Notes', type: 'LONG_TEXT' },
      ...auditFields,
    ],
    defaultColumns: [
      'status',
      'serialNumber',
      'imei',
      'msisdn',
      'providerId',
      'simTypeId',
      'price',
      'receivedAt',
      'activatedAt',
      'deactivatedAt',
      'recordNumber',
    ],
    views: [
      { name: 'Blank', status: ['blank'] },
      { name: 'Active', status: ['active'], isDefault: true },
      { name: 'Deactivate', status: ['deactivate'] },
      { name: 'All SIM cards' },
    ],
  },
  // ---------------------------------------------------------------------
  // The SIM batch documents. Each one is a purchase or a carrier request, and
  // each one is also the cost record for the SIMs it covers — which is why
  // they are documents with their own numbers and statuses rather than a date
  // column on the SIM.
  // ---------------------------------------------------------------------
  {
    tableName: 'sim_card_receive',
    nameSingular: 'sim-card-receive',
    namePlural: 'sim-card-receives',
    labelSingular: 'SIM card received',
    labelPlural: 'SIM cards received',
    icon: 'PackagePlus',
    menuParent: 'SIM cards',
    labelIdentifierFieldName: 'name',
    recordNumberPattern: 'TP-SIMRV{seq:6}',
    fields: [
      idField,
      recordNumberField('Receive no.'),
      {
        name: 'status',
        label: 'Status',
        type: 'SELECT',
        isNullable: false,
        // Posting is an action, not an edit: the status moves because stock was
        // created, so the field is the record of that rather than the trigger.
        isReadOnly: true,
        defaultValue: 'unposted',
        options: [
          { value: 'unposted', label: 'Unposted', tone: 'pending' },
          { value: 'posted', label: 'Posted', tone: 'done' },
          { value: 'canceled', label: 'Canceled', tone: 'archived' },
        ],
      },
      { name: 'receiveDate', label: 'Receive date', type: 'DATE' },
      {
        name: 'name',
        label: 'Name',
        type: 'TEXT',
        isNullable: false,
        isSearchable: true,
      },
      {
        name: 'description',
        label: 'Description',
        type: 'TEXT',
        isSearchable: true,
      },
      lookupRelation('providerId', 'Provider', 'sim-card-providers'),
      lookupRelation('simTypeId', 'SIM type', 'sim-card-types', 'RESTRICT', [
        'providerId',
        'providerId',
      ]),
      { name: 'price', label: 'Price', type: 'CURRENCY' },
      {
        name: 'batchQty',
        label: 'Qty',
        type: 'NUMBER',
        isNullable: false,
        defaultValue: 0,
      },
      {
        name: 'total',
        label: 'Total',
        type: 'CURRENCY',
        // price × qty, stamped on write. Editable, it would be the one number
        // in the system that can disagree with its own inputs.
        isReadOnly: true,
      },
      { name: 'prefix', label: 'Prefix', type: 'TEXT' },
      {
        name: 'batchStartNumber',
        label: 'Batch start number',
        type: 'TEXT',
        isSearchable: true,
      },
      {
        name: 'batchEndNumber',
        label: 'Batch end number',
        type: 'TEXT',
        // Start plus quantity. Typing it in is a second chance to get it wrong.
        isReadOnly: true,
        isSearchable: true,
      },
      {
        name: 'iccidPrefix',
        label: 'ICCID prefix',
        type: 'TEXT',
        isNullable: false,
        defaultValue: '89675031',
      },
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
      'receiveDate',
      'recordNumber',
      'name',
      'description',
      'providerId',
      'simTypeId',
      'price',
      'batchQty',
      'total',
    ],
    views: [
      { name: 'Unposted', status: ['unposted'], isDefault: true },
      { name: 'Posted', status: ['posted'] },
      { name: 'Canceled', status: ['canceled'] },
      { name: 'All receives' },
    ],
  },
  {
    tableName: 'sim_card_activation',
    nameSingular: 'sim-card-activation',
    namePlural: 'sim-card-activations',
    labelSingular: 'SIM card activation',
    labelPlural: 'SIM card activations',
    icon: 'SignalHigh',
    menuParent: 'SIM cards',
    labelIdentifierFieldName: 'name',
    recordNumberPattern: 'TP-SIMAC{seq:6}',
    fields: [
      idField,
      recordNumberField('Batch no.'),
      {
        name: 'status',
        label: 'Status',
        type: 'SELECT',
        isNullable: false,
        isReadOnly: true,
        defaultValue: 'request',
        options: [
          { value: 'request', label: 'Request', tone: 'pending' },
          { value: 'emailed', label: 'Emailed', tone: 'progress' },
          { value: 'activated', label: 'Activated', tone: 'active' },
          { value: 'canceled', label: 'Canceled', tone: 'archived' },
        ],
      },
      { name: 'requestDate', label: 'Request date', type: 'DATE' },
      { name: 'activationDate', label: 'Activation date', type: 'DATE' },
      {
        name: 'name',
        label: 'Name',
        type: 'TEXT',
        isNullable: false,
        isSearchable: true,
      },
      {
        name: 'description',
        label: 'Description',
        type: 'TEXT',
        isSearchable: true,
      },
      lookupRelation('providerId', 'Provider', 'sim-card-providers'),
      lookupRelation('simTypeId', 'SIM type', 'sim-card-types', 'RESTRICT', [
        'providerId',
        'providerId',
      ]),
      { name: 'price', label: 'Price', type: 'CURRENCY' },
      {
        name: 'batchQty',
        label: 'Qty',
        type: 'NUMBER',
        isNullable: false,
        defaultValue: 0,
      },
      {
        name: 'total',
        label: 'Total',
        type: 'CURRENCY',
        // price × qty, stamped on write. Editable, it would be the one number
        // in the system that can disagree with its own inputs.
        isReadOnly: true,
      },
      {
        name: 'emailedAt',
        label: 'Emailed',
        type: 'DATE_TIME',
        isReadOnly: true,
      },
      ...auditFields,
    ],
    defaultColumns: [
      'status',
      'recordNumber',
      'requestDate',
      'activationDate',
      'name',
      'description',
      'providerId',
      'simTypeId',
      'price',
      'batchQty',
      'total',
    ],
    views: [
      { name: 'Request', status: ['request'], isDefault: true },
      { name: 'Emailed', status: ['emailed'] },
      { name: 'Activated', status: ['activated'] },
      { name: 'Canceled', status: ['canceled'] },
      { name: 'All activations' },
    ],
  },
  {
    tableName: 'sim_card_deactivation',
    nameSingular: 'sim-card-deactivation',
    namePlural: 'sim-card-deactivations',
    labelSingular: 'SIM card deactivation',
    labelPlural: 'SIM card deactivations',
    icon: 'PowerOff',
    menuParent: 'SIM cards',
    labelIdentifierFieldName: 'name',
    // note: the audit records the receive and activation patterns from live
    // numbers (`TP-SIMRV000028`, `TP-SIMAC000198`) but never shows a
    // deactivation number — no list column exposed it. `SIMDE` follows the two
    // that are known; the real pattern is unspecified.
    recordNumberPattern: 'TP-SIMDE{seq:6}',
    fields: [
      idField,
      recordNumberField('Batch no.'),
      {
        name: 'status',
        label: 'Status',
        type: 'SELECT',
        isNullable: false,
        isReadOnly: true,
        defaultValue: 'request',
        options: [
          { value: 'request', label: 'Request', tone: 'pending' },
          { value: 'emailed', label: 'Emailed', tone: 'progress' },
          { value: 'deactivated', label: 'Deactivated', tone: 'inactive' },
          { value: 'canceled', label: 'Canceled', tone: 'archived' },
        ],
      },
      { name: 'requestDate', label: 'Request date', type: 'DATE' },
      { name: 'deactivationDate', label: 'Deactivation date', type: 'DATE' },
      {
        name: 'name',
        label: 'Name',
        type: 'TEXT',
        isNullable: false,
        isSearchable: true,
      },
      {
        name: 'description',
        label: 'Description',
        type: 'TEXT',
        isSearchable: true,
      },
      lookupRelation('providerId', 'Provider', 'sim-card-providers'),
      lookupRelation('simTypeId', 'SIM type', 'sim-card-types', 'RESTRICT', [
        'providerId',
        'providerId',
      ]),
      { name: 'price', label: 'Price', type: 'CURRENCY' },
      {
        name: 'batchQty',
        label: 'Qty',
        type: 'NUMBER',
        isNullable: false,
        defaultValue: 0,
      },
      {
        name: 'total',
        label: 'Total',
        type: 'CURRENCY',
        // price × qty, stamped on write. Editable, it would be the one number
        // in the system that can disagree with its own inputs.
        isReadOnly: true,
      },
      {
        name: 'emailedAt',
        label: 'Emailed',
        type: 'DATE_TIME',
        isReadOnly: true,
      },
      ...auditFields,
    ],
    defaultColumns: [
      'status',
      'recordNumber',
      'requestDate',
      'deactivationDate',
      'name',
      'description',
      'providerId',
      'simTypeId',
      'price',
      'batchQty',
      'total',
    ],
    views: [
      { name: 'Request', status: ['request'], isDefault: true },
      { name: 'Emailed', status: ['emailed'] },
      { name: 'Deactivated', status: ['deactivated'] },
      { name: 'Canceled', status: ['canceled'] },
      { name: 'All deactivations' },
    ],
  },
];
