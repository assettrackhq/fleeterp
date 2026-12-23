import type { ImportObjectName } from '@fleeterp/contracts';
import type { ObjectDefinition } from '#/metadata/metadataService';
import { isRequired, parseValues } from '#/metadata/recordValues';
import type { AnyRow } from '#/metadata/row';
import { parseCsvFieldValue } from '#/modules/field/parseCsvFieldValue';
import { type columnsFor, IMPORT_SETTINGS } from './importColumns';
import type { ReferenceIndex } from './importReferences';
import { referenceToken } from './importReferences';

export type RowFields = {
  values: AnyRow;
  key: string;
  keyColumn: string;
  errors: { column: string; message: string }[];
};

const messageFor = (error: unknown): string =>
  error instanceof Error ? error.message : 'Invalid value';

const resolveReference = (
  field: ObjectDefinition['fields'][number],
  references: Map<string, ReferenceIndex>,
  value: string,
): { id?: string; message?: string } => {
  if (field.relation === null) return {};
  const matches = references
    .get(field.relation.targetObjectName)
    ?.get(referenceToken(value));
  if (matches === undefined || matches.size === 0) {
    return { message: `${field.label} does not match a record` };
  }
  if (matches.size > 1) return { message: `${field.label} is ambiguous` };
  return { id: [...matches][0] };
};

const parseCell = (
  field: ObjectDefinition['fields'][number],
  value: string,
  references: Map<string, ReferenceIndex>,
): { value?: unknown; message?: string } => {
  const reference = resolveReference(field, references, value);
  if (reference.message !== undefined) return { message: reference.message };
  if (reference.id !== undefined) return { value: reference.id };
  if (
    field.options !== null &&
    !field.options.some((option) => option.value === value)
  ) {
    return { message: `${field.label} is not an allowed option` };
  }
  try {
    return { value: parseCsvFieldValue(field, value) };
  } catch (error) {
    return { message: messageFor(error) };
  }
};

export const prepareRowFields = (
  object: ObjectDefinition,
  objectName: ImportObjectName,
  header: ReturnType<typeof columnsFor>,
  cells: string[],
  references: Map<string, ReferenceIndex>,
): RowFields => {
  const keyField = IMPORT_SETTINGS[objectName].keyField;
  const result: RowFields = {
    values: {},
    key: '',
    keyColumn: keyField,
    errors: [],
  };
  for (const [columnIndex, cell] of header.cells) {
    const field = object.fields.find(
      (candidate) => candidate.name === cell.fieldName,
    );
    if (field === undefined) continue;
    const text = (cells[columnIndex] ?? '').trim();
    if (cell.fieldName === keyField) {
      result.key = referenceToken(text);
      result.keyColumn = cell.column;
      if (result.key === '')
        result.errors.push({
          column: cell.column,
          message: 'Duplicate key is required',
        });
    }
    if (text === '' && isRequired(field) && field.defaultValue === null) {
      result.errors.push({
        column: cell.column,
        message: `${field.label} is required`,
      });
      continue;
    }
    if (text === '' && field.defaultValue !== null) continue;
    try {
      const parsed =
        text === '' ? { value: null } : parseCell(field, text, references);
      if (parsed.message !== undefined) {
        result.errors.push({ column: cell.column, message: parsed.message });
        continue;
      }
      Object.assign(
        result.values,
        parseValues(object, { [field.name]: parsed.value }),
      );
    } catch (error) {
      result.errors.push({ column: cell.column, message: messageFor(error) });
    }
  }
  return result;
};
