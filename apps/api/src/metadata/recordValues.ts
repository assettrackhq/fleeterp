import { FIELD_VALUE_SCHEMAS, type FieldMetadata } from '@fleeterp/contracts';
import { ORPCError } from '@orpc/server';

import { getField, type ObjectDefinition } from './metadataService';
import type { AnyRow } from './row';

/**
 * A field the client may write. `isSystem` covers the audit trail and the id;
 * `isReadOnly` covers generated values such as the record number. Neither is
 * something a form should be able to set, whatever it puts in the payload.
 */
const isWritable = (field: FieldMetadata): boolean =>
  !field.isSystem && !field.isReadOnly;

/**
 * Required means: the column rejects null, nothing fills it in, and the client
 * is the only one who can. Everything else is optional at the API even when the
 * form chooses to ask for it.
 */
export const isRequired = (field: FieldMetadata): boolean =>
  isWritable(field) && !field.isNullable && field.defaultValue === null;

const DATE_TYPES = ['DATE', 'DATE_TIME'] as const;

/**
 * Dates cross the wire as ISO strings, which is the contract every Display
 * component reads; the column wants a Date. One conversion, at the boundary.
 */
const toColumnValue = (field: FieldMetadata, value: unknown): unknown => {
  if (value === null) return null;

  if (DATE_TYPES.some((type) => type === field.type)) {
    const date = new Date(String(value));

    if (Number.isNaN(date.getTime())) {
      throw new ORPCError('BAD_REQUEST', {
        message: `${field.label} is not a valid date`,
      });
    }

    return date;
  }

  return value;
};

/**
 * A relation is read as `{ id, label }` and stored as the id, so a client that
 * sends back what it was given writes the right thing. The label is display
 * data and never trusted: only the id is kept.
 */
const unwrapRelation = (field: FieldMetadata, value: unknown): unknown => {
  if (field.type !== 'RELATION_TO_ONE') return value;

  if (typeof value === 'object' && value !== null && 'id' in value) {
    return value.id;
  }

  return value;
};

/**
 * Validation is metadata-driven: which fields exist is a row in
 * `field_metadata`, so no static schema can describe a write. Each value is
 * parsed with the same `FIELD_VALUE_SCHEMAS` entry the form validates against,
 * and the error is keyed by field name so the form can show it inline.
 */
export const parseValues = (
  object: ObjectDefinition,
  values: AnyRow,
): AnyRow => {
  const parsed: AnyRow = {};

  for (const [name, value] of Object.entries(values)) {
    const field = getField(object, name);

    if (!isWritable(field)) {
      throw new ORPCError('BAD_REQUEST', {
        message: `${field.label} is read-only`,
        data: { field: name },
      });
    }

    if (value === null || value === undefined || value === '') {
      if (!field.isNullable) {
        throw new ORPCError('BAD_REQUEST', {
          message: `${field.label} is required`,
          data: { field: name },
        });
      }

      parsed[name] = null;
      continue;
    }

    const result = FIELD_VALUE_SCHEMAS[field.type].safeParse(
      unwrapRelation(field, value),
    );

    if (!result.success) {
      throw new ORPCError('BAD_REQUEST', {
        message: `${field.label} is not a valid ${field.type.toLowerCase()}`,
        data: { field: name, issues: result.error.issues },
      });
    }

    parsed[name] = toColumnValue(field, result.data);
  }

  return parsed;
};

/** The labels of the required fields a write left empty, for one message. */
export const missingRequiredLabels = (
  object: ObjectDefinition,
  values: AnyRow,
): string[] =>
  object.fields
    .filter((field) => isRequired(field) && values[field.name] == null)
    .map((field) => field.label);
