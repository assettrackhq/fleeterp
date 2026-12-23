import type {
  DuplicateMode,
  ImportError,
  ImportObjectName,
} from '@fleeterp/contracts';
import { getObject } from '#/metadata/metadataService';
import type { AnyRow } from '#/metadata/row';

import { columnsFor, IMPORT_SETTINGS } from './importColumns';
import {
  loadExisting,
  loadReferences,
  referenceToken,
} from './importReferences';
import { prepareRowFields } from './importRow';
import type { ImportValidation, PreparedImportRow } from './importTypes';

const keyFor = (objectName: ImportObjectName, row: AnyRow): string[] =>
  objectName === 'customers'
    ? [referenceToken(row.externalRef), referenceToken(row.recordNumber)]
    : [referenceToken(row[IMPORT_SETTINGS[objectName].keyField])];

const addError = (
  target: Map<number, ImportError[]>,
  row: number,
  column: string,
  message: string,
) => {
  target.set(row, [...(target.get(row) ?? []), { row, column, message }]);
};

const relationTargets = (object: Awaited<ReturnType<typeof getObject>>) => [
  ...new Set(
    object.fields.flatMap((field) =>
      field.relation === null ? [] : [field.relation.targetObjectName],
    ),
  ),
];

const existingIndex = (
  objectName: ImportObjectName,
  records: AnyRow[],
): Map<string, AnyRow[]> => {
  const result = new Map<string, AnyRow[]>();
  for (const record of records) {
    for (const key of keyFor(objectName, record)) {
      if (key === '') continue;
      result.set(key, [...(result.get(key) ?? []), record]);
    }
  }
  return result;
};

const duplicateFileRows = (
  objectName: ImportObjectName,
  rows: string[][],
  header: ReturnType<typeof columnsFor>,
): Set<number> => {
  const setting = IMPORT_SETTINGS[objectName];
  const keyIndex = [...header.cells.entries()].find(
    ([, cell]) => cell.fieldName === setting.keyField,
  )?.[0];
  if (keyIndex === undefined) return new Set();

  const occurrences = new Map<string, number[]>();
  rows.forEach((cells, index) => {
    const key = referenceToken(cells[keyIndex]);
    if (key !== '')
      occurrences.set(key, [...(occurrences.get(key) ?? []), index + 2]);
  });
  return new Set(
    [...occurrences.values()].flatMap((rowNumbers) =>
      rowNumbers.length > 1 ? rowNumbers : [],
    ),
  );
};

export const validateImport = async (
  workspaceId: string,
  objectName: ImportObjectName,
  headerCells: string[],
  rows: string[][],
  duplicateMode: DuplicateMode,
): Promise<ImportValidation> => {
  const object = await getObject(workspaceId, objectName);
  const header = columnsFor(object, headerCells);
  const errorsByRow = new Map<number, ImportError[]>();
  const fileErrors: ImportError[] = [...header.errors];

  if (rows.length > 10_000) {
    fileErrors.push({
      row: 1,
      column: 'file',
      message: 'A file may contain at most 10,000 rows',
    });
  }
  if (headerCells.length === 0) {
    fileErrors.push({
      row: 1,
      column: 'file',
      message: 'The CSV has no header row',
    });
  }
  if (fileErrors.length > 0) {
    return {
      rows: [],
      errors: fileErrors,
      skippedCount: 0,
      hasFileErrors: true,
    };
  }

  const fileDuplicates = duplicateFileRows(objectName, rows, header);
  for (const row of fileDuplicates) {
    addError(
      errorsByRow,
      row,
      IMPORT_SETTINGS[objectName].keyField,
      'Duplicate key within the file',
    );
  }

  const [references, existing] = await Promise.all([
    loadReferences(workspaceId, relationTargets(object)),
    loadExisting(workspaceId, objectName),
  ]);
  const existingByKey = existingIndex(objectName, existing);
  const prepared: PreparedImportRow[] = [];
  let skippedCount = 0;

  for (const [index, cells] of rows.entries()) {
    const rowNumber = index + 2;
    const { values, key, keyColumn, errors } = prepareRowFields(
      object,
      objectName,
      header,
      cells,
      references,
    );
    for (const error of errors) {
      addError(errorsByRow, rowNumber, error.column, error.message);
    }

    if (cells.length > headerCells.length) {
      addError(
        errorsByRow,
        rowNumber,
        'row',
        'More cells than the header contains',
      );
    }
    const matches =
      key === ''
        ? []
        : [
            ...new Map(
              (existingByKey.get(key) ?? []).map((record) => [
                String(record.id),
                record,
              ]),
            ).values(),
          ];
    if (matches.length > 1) {
      addError(
        errorsByRow,
        rowNumber,
        keyColumn,
        'Duplicate key matches more than one existing record',
      );
    }
    if (errorsByRow.has(rowNumber)) continue;
    if (matches.length === 1 && duplicateMode === 'skip') {
      skippedCount += 1;
      continue;
    }
    prepared.push({ rowNumber, key, values, existing: matches[0] });
  }

  return {
    rows: prepared,
    errors: [...fileErrors, ...[...errorsByRow.values()].flat()].sort(
      (a, b) => a.row - b.row,
    ),
    skippedCount,
    hasFileErrors: false,
  };
};
