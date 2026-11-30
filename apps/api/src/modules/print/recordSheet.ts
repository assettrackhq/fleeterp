import type { Column, Content } from 'pdfmake/interfaces';
import type { TextFormat } from '#/lib/format';
import {
  fieldText,
  isSignatureField,
  signatureFileId,
} from '#/metadata/fieldText';
import type { ObjectDefinition } from '#/metadata/metadataService';
import type { AnyRow } from '#/metadata/row';
import { readAttachment } from '#/modules/attachment/attachmentService';
import { detailRows } from './letterhead';

// pdfmake draws these two; anything else prints as "Signed".
const DRAWABLE = new Set(['image/png', 'image/jpeg']);

// A value longer than this gets the full width of the page.
const SHORT_TEXT = 48;

/**
 * Any record as a printed sheet: every field a person filled in, in catalogue
 * order, as label and value — the fields the header already shows left out.
 * Read from metadata, so a field added to the object is on the page without a
 * change to any layout.
 */
export const recordSheet = (
  object: ObjectDefinition,
  row: AnyRow,
  format: TextFormat,
  shownElsewhere: ReadonlySet<string>,
): Content[] => {
  const entries = object.fields
    .filter(
      (field) =>
        !field.isSystem &&
        !isSignatureField(field) &&
        !shownElsewhere.has(field.name),
    )
    .toSorted((left, right) => left.position - right.position)
    .map((field): [string, string] => [
      field.label,
      fieldText(field, row[field.name], format),
    ])
    .filter(([, text]) => text !== '');

  const short = entries.filter(([, text]) => text.length <= SHORT_TEXT);
  const long = entries.filter(([, text]) => text.length > SHORT_TEXT);
  const half = Math.ceil(short.length / 2);

  return [
    {
      columns: [
        detailRows(short.slice(0, half), [100, '*']),
        detailRows(short.slice(half), [100, '*']),
      ],
      columnGap: 16,
      margin: [0, 0, 0, 8],
    },
    ...(long.length === 0 ? [] : [detailRows(long, [100, '*'])]),
  ];
};

const signatureImage = async (
  workspaceId: string,
  value: unknown,
): Promise<Content> => {
  const fileId = signatureFileId(value);
  const file =
    fileId === null ? null : await readAttachment(workspaceId, fileId);

  if (file !== null && DRAWABLE.has(file.mimeType)) {
    return {
      image: `data:${file.mimeType};base64,${file.bytes.toString('base64')}`,
      fit: [180, 60],
    };
  }

  return { text: fileId === null ? ' ' : 'Signed', margin: [0, 44, 0, 0] };
};

/** The record's signatures side by side, each over a line and its label. */
export const signatureRow = async (
  workspaceId: string,
  object: ObjectDefinition,
  row: AnyRow,
): Promise<Content> => {
  const fields = object.fields.filter(isSignatureField);
  const columns = await Promise.all(
    fields.map(
      async (field): Promise<Column> => ({
        width: '*',
        stack: [
          await signatureImage(workspaceId, row[field.name]),
          {
            canvas: [
              { type: 'line', x1: 0, y1: 0, x2: 180, y2: 0, lineWidth: 0.5 },
            ],
            margin: [0, 2, 0, 2],
          },
          { text: field.label, color: '#666666' },
        ],
      }),
    ),
  );

  return { columns, columnGap: 24, margin: [0, 16, 0, 0] };
};
