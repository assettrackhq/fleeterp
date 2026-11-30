// The closed set of field types. Everything the generic engine can render,
// filter, validate, import and export is keyed off this union — adding a type
// means adding one entry here and one folder under record-field.
//
// Kept deliberately smaller than Twenty's 25: dropped ACTOR, TS_VECTOR,
// POSITION, MORPH_RELATION and RICH_TEXT because nothing in the FleetERP domain
// needs them yet. Added IMEI and MSISDN because SIM and device identifiers are
// validated in a dozen places and deserve to be a type rather than a
// convention, and MONTH because a billing period is a month and a year — the
// legacy "Add Billing Period" control — and a DATE would invent a day.
export const FIELD_TYPES = [
  'TEXT',
  'LONG_TEXT',
  'NUMBER',
  'CURRENCY',
  'BOOLEAN',
  'DATE',
  'DATE_TIME',
  'MONTH',
  'SELECT',
  'MULTI_SELECT',
  'EMAIL',
  'PHONE',
  'LINK',
  'UUID',
  'IMEI',
  'MSISDN',
  'RELATION_TO_ONE',
  'RELATION_TO_MANY',
  'FILES',
  'SIGNATURE',
  'ADDRESS',
  'JSON',
] as const;

export type FieldType = (typeof FIELD_TYPES)[number];
