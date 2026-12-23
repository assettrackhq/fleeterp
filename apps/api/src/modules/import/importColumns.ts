import type { ImportObjectName } from '@fleeterp/contracts';
import type { ObjectDefinition } from '#/metadata/metadataService';
import { isRequired } from '#/metadata/recordValues';
import type { ImportCell } from './importTypes';

export const IMPORT_SETTINGS = {
  customers: {
    keyField: 'externalRef',
    template: ['Customer number', 'Business name'],
  },
  assets: {
    keyField: 'imei',
    template: ['IMEI', 'Asset name', 'Asset type'],
  },
  'sim-cards': {
    keyField: 'iccid',
    template: ['ICCID', 'Serial no.'],
  },
} as const;

export const normaliseColumn = (value: string): string =>
  value.toLowerCase().replaceAll(/[^a-z0-9]/g, '');

const aliasesFor = (
  objectName: ImportObjectName,
  fieldName: string,
): string[] =>
  objectName === 'customers' && fieldName === 'externalRef'
    ? ['customerNumber', 'customerNo', 'recordNumber']
    : [];

export const columnsFor = (
  object: ObjectDefinition,
  header: string[],
): {
  cells: Map<number, ImportCell>;
  errors: {
    row: number;
    column: string;
    message: string;
  }[];
} => {
  const fields = object.fields.filter(
    (field) => !field.isSystem && !field.isReadOnly,
  );
  const byAlias = new Map<string, (typeof fields)[number]>();

  for (const field of fields) {
    for (const alias of [
      field.name,
      field.label,
      ...aliasesFor(object.namePlural as ImportObjectName, field.name),
    ]) {
      byAlias.set(normaliseColumn(alias), field);
    }
  }

  const seen = new Set<string>();
  const cells = new Map<number, ImportCell>();
  const errors: { row: number; column: string; message: string }[] = [];

  header.forEach((column, index) => {
    const alias = normaliseColumn(column);
    if (alias === 'error') return;
    if (seen.has(alias)) {
      errors.push({ row: 1, column, message: 'Duplicate column header' });
      return;
    }
    seen.add(alias);

    const field = byAlias.get(alias);
    if (field === undefined) {
      errors.push({
        row: 1,
        column: column || `Column ${index + 1}`,
        message: 'Unknown column header',
      });
      return;
    }
    cells.set(index, { fieldName: field.name, column, value: '' });
  });

  const required = fields.filter(
    (field) =>
      (isRequired(field) && field.defaultValue === null) ||
      field.name ===
        IMPORT_SETTINGS[object.namePlural as ImportObjectName].keyField,
  );
  const present = new Set([...cells.values()].map((cell) => cell.fieldName));

  for (const field of required) {
    if (!present.has(field.name)) {
      errors.push({
        row: 1,
        column: field.name === 'externalRef' ? 'Customer number' : field.label,
        message: 'Missing required column',
      });
    }
  }

  return { cells, errors };
};
