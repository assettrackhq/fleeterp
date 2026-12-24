import type {
  FieldMetadata,
  RecordExport,
  ReportExport,
  ReportPage,
} from '@fleeterp/contracts';
import { ORPCError } from '@orpc/server';

import { isTimeZone } from '#/lib/format';
import { getField, getObject } from '#/metadata/metadataService';
import { isAssignedOnly } from '#/metadata/readScope';
import type { ActorContext } from '#/metadata/recordRules';
import { list } from '#/metadata/recordService';
import type { AnyRow } from '#/metadata/row';
import { type ReportReader, runReport } from '#/modules/report/registry';
import { workspaceLocale } from '#/modules/workspace/profileService';
import { sheetFile } from './sheetFile';

// The legacy asset table is about 20,000 rows; this is room for it twice over.
export const EXPORT_ROW_LIMIT = 50_000;

const PAGE_SIZE = 200;

type Page = { rows: AnyRow[]; nextCursor: string | null };

/**
 * Every page a paged read returns, by walking its cursor — the same pages a
 * screen would scroll through, so an export can never include a row the list
 * would not show.
 *
 * note: gathered in memory, which is tens of megabytes at the limit; past it,
 * the `export` queue (stack/03-backend.md) writes to storage in the background.
 */
const everyRow = async (
  read: (cursor: string | undefined) => Promise<Page>,
): Promise<AnyRow[]> => {
  const rows: AnyRow[] = [];
  let cursor: string | undefined;

  do {
    const page = await read(cursor);

    rows.push(...page.rows);

    if (rows.length > EXPORT_ROW_LIMIT) {
      throw new ORPCError('BAD_REQUEST', {
        message: `That is more than ${EXPORT_ROW_LIMIT.toLocaleString('en')} rows: narrow it with a filter first`,
      });
    }

    cursor = page.nextCursor ?? undefined;
  } while (cursor !== undefined);

  return rows;
};

const zoneOf = (timeZone: string | undefined): string => {
  if (timeZone === undefined) return 'UTC';

  if (!isTimeZone(timeZone)) {
    throw new ORPCError('BAD_REQUEST', {
      message: `No time zone named ${timeZone}`,
    });
  }

  return timeZone;
};

/** A list, filtered, sorted and searched as on screen, with every row. */
export const exportRecords = async (
  workspaceId: string,
  { format, timeZone, fieldNames, ...query }: RecordExport,
  actor?: ActorContext,
): Promise<File> => {
  const object = await getObject(workspaceId, query.objectName);
  const fields: FieldMetadata[] =
    fieldNames?.map((name) => getField(object, name)) ??
    object.fields.filter((field) => !field.isSystem);

  if (query.objectName === 'job-forms' && isAssignedOnly(actor)) {
    throw new ORPCError('FORBIDDEN', {
      message: 'Ask a job dispatcher to export job forms.',
    });
  }
  const rows = await everyRow(async (cursor) => {
    const page = await list(
      workspaceId,
      {
        ...query,
        cursor,
        limit: PAGE_SIZE,
      },
      actor,
    );

    return { rows: page.records, nextCursor: page.nextCursor };
  });

  return sheetFile(format, object.labelPlural, fields, rows, {
    locale: await workspaceLocale(workspaceId),
    timeZone: zoneOf(timeZone),
  });
};

/** A report with every row, under the same checks as running it. */
export const exportReport = async (
  reader: ReportReader,
  { format, timeZone, ...query }: ReportExport,
): Promise<File> => {
  let first: ReportPage | undefined;

  const rows = await everyRow(async (cursor) => {
    const page = await runReport(reader, {
      ...query,
      cursor,
      limit: PAGE_SIZE,
    });

    first ??= page;

    return { rows: page.rows, nextCursor: page.nextCursor };
  });

  return sheetFile(
    format,
    first?.label ?? query.reportName,
    first?.fields ?? [],
    rows,
    {
      locale: await workspaceLocale(reader.workspaceId),
      timeZone: zoneOf(timeZone),
    },
  );
};
