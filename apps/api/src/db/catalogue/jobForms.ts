import type { SeedObject } from './fields';
import {
  auditFields,
  customerRelation,
  idField,
  lookupRelation,
  recordNumberField,
} from './fields';

/** The work order a technician fills in on site. */
export const jobFormObjects: SeedObject[] = [
  {
    tableName: 'job_form',
    nameSingular: 'job-form',
    namePlural: 'job-forms',
    labelSingular: 'Job form',
    labelPlural: 'Job forms',
    icon: 'ClipboardList',
    // The form number is the handle: it is what the print view, the customer
    // copy and every phone call about a job refer to.
    labelIdentifierFieldName: 'recordNumber',
    recordNumberPattern: 'TP-JB{seq:6}',
    fields: [
      idField,
      recordNumberField('Form no.'),
      {
        name: 'status',
        label: 'Status',
        type: 'SELECT',
        isNullable: false,
        // A form starts where the lifecycle starts.
        defaultValue: 'prepared',
        // Which of these a user may actually set is decided by permission and
        // by the transition graph — see modules/job-form/rules.ts.
        options: [
          { value: 'prepared', label: 'Prepared', tone: 'pending' },
          { value: 'signed', label: 'Signed', tone: 'progress' },
          { value: 'programmed', label: 'Programmed', tone: 'progress' },
          { value: 'completed', label: 'Completed', tone: 'done' },
        ],
      },
      {
        name: 'type',
        label: 'Type',
        type: 'SELECT',
        isNullable: false,
        defaultValue: 'tracking',
        options: [
          { value: 'tracking', label: 'Tracking', tone: 'neutral' },
          { value: 'tinting', label: 'Tinting / Laminate', tone: 'neutral' },
        ],
      },
      {
        ...lookupRelation('taskTypeId', 'Task', 'task-types', 'RESTRICT'),
        isNullable: false,
      },
      { name: 'otherTask', label: 'Other task', type: 'TEXT' },
      { name: 'jobDate', label: 'Date', type: 'DATE' },
      { name: 'startTime', label: 'Time', type: 'TEXT' },
      { name: 'technician', label: 'Technician', type: 'TEXT' },
      customerRelation(),
      {
        name: 'vehicleNo',
        label: 'Vessel no. / name',
        type: 'TEXT',
        isSearchable: true,
      },
      { name: 'makeModel', label: 'Make & model', type: 'TEXT' },
      { name: 'colour', label: 'Colour', type: 'TEXT' },
      { name: 'vehicleYear', label: 'Year', type: 'TEXT' },
      {
        name: 'transmission',
        label: 'Transmission',
        type: 'SELECT',
        isNullable: false,
        defaultValue: 'na',
        options: [
          { value: 'na', label: 'NA', tone: 'neutral' },
          { value: 'automatic', label: 'Automatic', tone: 'neutral' },
          { value: 'manual', label: 'Manual', tone: 'neutral' },
        ],
      },
      lookupRelation('oldAssetId', 'Old asset', 'assets', 'SET_NULL', [
        'customerId',
        'customerId',
      ]),
      lookupRelation('newAssetId', 'New asset', 'assets', 'SET_NULL', [
        'customerId',
        'customerId',
      ]),
      { name: 'assetNote', label: 'Asset note', type: 'LONG_TEXT' },
      { name: 'checklists', label: 'Checklists', type: 'JSON' },
      { name: 'details', label: 'Variant details', type: 'JSON' },
      { name: 'photos', label: 'Job photos', type: 'FILES' },
      { name: 'trackerMl', label: 'Tracker ML', type: 'TEXT' },
      {
        name: 'stickerSupplied',
        label: 'Sticker supplied',
        type: 'BOOLEAN',
        isNullable: false,
        defaultValue: false,
      },
      { name: 'authorizationName', label: 'Authorised by', type: 'TEXT' },
      {
        name: 'authorizationSignature',
        label: 'Authorisation signature',
        type: 'SIGNATURE',
      },
      { name: 'clientName', label: 'Client name', type: 'TEXT' },
      {
        name: 'clientSignature',
        label: 'Client signature',
        type: 'SIGNATURE',
      },
      { name: 'commissionedBy', label: 'Commissioned by', type: 'TEXT' },
      { name: 'installEndAt', label: 'Installation end', type: 'DATE_TIME' },
      {
        name: 'completedAt',
        label: 'Completed',
        type: 'DATE_TIME',
        isReadOnly: true,
      },
      { name: 'notes', label: 'Notes', type: 'LONG_TEXT' },
      ...auditFields,
    ],
    defaultColumns: [
      'status',
      'vehicleNo',
      'customerId',
      'jobDate',
      'startTime',
      'technician',
      'taskTypeId',
      'recordNumber',
      'oldAssetId',
      'newAssetId',
    ],
    // The tabs the legacy list screen hardcodes, as rows.
    views: [
      {
        name: 'Open',
        status: ['prepared', 'signed', 'programmed'],
        sorts: [{ fieldName: 'jobDate', direction: 'desc' }],
        isDefault: true,
      },
      { name: 'Prepared', status: ['prepared'] },
      { name: 'Signed', status: ['signed'] },
      { name: 'Programmed', status: ['programmed'] },
      {
        name: 'Completed',
        status: ['completed'],
        sorts: [{ fieldName: 'jobDate', direction: 'desc' }],
      },
      {
        name: 'All job forms',
        sorts: [{ fieldName: 'jobDate', direction: 'desc' }],
      },
    ],
  },
  {
    tableName: 'job_form_device',
    nameSingular: 'job-form-device',
    namePlural: 'job-form-devices',
    labelSingular: 'Job device',
    labelPlural: 'Job devices',
    icon: 'Cpu',
    showInMenu: false,
    labelIdentifierFieldName: 'recordNumber',
    recordNumberPattern: 'TP-JBD{seq:8}',
    fields: [
      idField,
      recordNumberField('Device line no.'),
      {
        ...lookupRelation('jobFormId', 'Job form', 'job-forms', 'CASCADE'),
        isNullable: false,
      },
      {
        name: 'deviceAction',
        label: 'Work',
        type: 'SELECT',
        isNullable: false,
        defaultValue: 'install',
        options: [
          { value: 'install', label: 'Install', tone: 'active' },
          { value: 'replace', label: 'Replace', tone: 'progress' },
          { value: 'remove', label: 'Remove', tone: 'inactive' },
        ],
      },
      lookupRelation('oldAssetId', 'Old asset', 'assets', 'SET_NULL'),
      lookupRelation('newAssetId', 'New asset', 'assets', 'SET_NULL'),
      { name: 'vehiclePosition', label: 'Position in vehicle', type: 'TEXT' },
      lookupRelation('simCardId', 'SIM card', 'sim-cards', 'SET_NULL'),
      ...auditFields,
    ],
    defaultColumns: [
      'recordNumber',
      'deviceAction',
      'oldAssetId',
      'newAssetId',
      'vehiclePosition',
      'simCardId',
    ],
  },
];
