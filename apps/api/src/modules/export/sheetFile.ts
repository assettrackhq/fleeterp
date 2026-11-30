import type { ExportFormat, FieldMetadata } from '@fleeterp/contracts';
import writeXlsxFile, { type Cell } from 'write-excel-file/node';

import { type TextFormat, wallClock } from '#/lib/format';
import { fieldCell, type SheetCell } from '#/metadata/fieldCell';
import type { AnyRow } from '#/metadata/row';

export type SheetOptions = TextFormat;

const XLSX_TYPE =
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

const xlsxCell = (cell: SheetCell | null, timeZone: string): Cell => {
  if (cell === null) return null;

  switch (cell.kind) {
    case 'text':
      return { value: cell.value, type: String };
    case 'number':
      return { value: cell.value, type: Number };
    case 'money':
      return { value: cell.value, type: Number, format: '#,##0.00' };
    case 'date':
      return { value: cell.value, type: Date, format: 'd mmm yyyy' };
    case 'dateTime':
      return {
        value: wallClock(cell.value, timeZone),
        type: Date,
        format: 'd mmm yyyy hh:mm',
      };
  }
};

// Machine-readable rather than pretty: a CSV is read by another program as
// often as by a person, and ISO dates and plain numbers survive both.
const csvText = (cell: SheetCell | null, timeZone: string): string => {
  if (cell === null) return '';

  switch (cell.kind) {
    case 'text':
      // A spreadsheet runs a cell starting with one of these as a formula, so
      // text typed into a record could execute on whoever opens the export
      // (OWASP "CSV injection"). The leading apostrophe keeps it text.
      return /^[=+\-@\t\r]/.test(cell.value) ? `'${cell.value}` : cell.value;
    case 'number':
    case 'money':
      return String(cell.value);
    case 'date':
      return cell.value.toISOString().slice(0, 10);
    case 'dateTime':
      return wallClock(cell.value, timeZone)
        .toISOString()
        .slice(0, 16)
        .replace('T', ' ');
  }
};

// RFC 4180: quote a value holding a delimiter, a quote or a line break, and
// double the quotes inside it.
const csvEscape = (value: string): string =>
  /[",\r\n]/.test(value) ? `"${value.replaceAll('"', '""')}"` : value;

// Excel reads a CSV as the machine's code page unless it starts with a BOM,
// which turns every "Ö" in a customer's name into two characters.
const toCsv = (
  cells: (SheetCell | null)[][],
  fields: FieldMetadata[],
  timeZone: string,
): string =>
  `﻿${[
    fields.map((field) => csvEscape(field.label)).join(','),
    ...cells.map((row) =>
      row.map((cell) => csvEscape(csvText(cell, timeZone))).join(','),
    ),
  ].join('\r\n')}`;

const WIDEST_COLUMN = 60;

const columnWidths = (fields: FieldMetadata[], cells: (SheetCell | null)[][]) =>
  fields.map((field, column) => ({
    width: Math.min(
      WIDEST_COLUMN,
      2 +
        Math.max(
          field.label.length,
          ...cells.slice(0, 500).map((row) => {
            const cell = row[column];

            return cell?.kind === 'text' ? cell.value.length : 12;
          }),
        ),
    ),
  }));

// A sheet name is at most 31 characters and cannot hold []:*?/\
const sheetName = (title: string): string =>
  title.replaceAll(/[[\]:*?/\\]/g, ' ').slice(0, 31);

const fileName = (title: string, format: ExportFormat): string =>
  `${title
    .toLowerCase()
    .replaceAll(/[^a-z0-9]+/g, '-')
    .replaceAll(
      /^-|-$/g,
      '',
    )}-${new Date().toISOString().slice(0, 10)}.${format}`;

/** The rows as a workbook or a CSV, with the fields as the header row. */
export const sheetFile = async (
  format: ExportFormat,
  title: string,
  fields: FieldMetadata[],
  rows: AnyRow[],
  options: SheetOptions,
): Promise<File> => {
  const { timeZone } = options;
  const cells = rows.map((row) =>
    fields.map((field) => fieldCell(field, row[field.name], options)),
  );

  if (format === 'csv') {
    return new File([toCsv(cells, fields, timeZone)], fileName(title, format), {
      type: 'text/csv;charset=utf-8',
    });
  }

  const workbook = await writeXlsxFile(
    [
      fields.map((field) => ({
        value: field.label,
        fontWeight: 'bold' as const,
      })),
      ...cells.map((row) => row.map((cell) => xlsxCell(cell, timeZone))),
    ],
    {
      sheet: sheetName(title),
      columns: columnWidths(fields, cells),
      stickyRowsCount: 1,
    },
  ).toBuffer();

  return new File([new Uint8Array(workbook)], fileName(title, format), {
    type: XLSX_TYPE,
  });
};
