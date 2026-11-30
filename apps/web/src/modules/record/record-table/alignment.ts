import type { FieldMetadata } from '@fleeterp/contracts';
import { getFieldTypeDefinition } from '@/modules/field/registry';

/**
 * A column's alignment is a property of its field type — money and counts read
 * right, flags read centred — and the registry is where that is decided.
 *
 * The header takes the same class as the cells below it. A right-aligned column
 * under a left-aligned label is the small thing that makes a table look wrong
 * without anyone being able to say why.
 */
export const ALIGN_CLASS = {
  left: 'justify-start text-left',
  right: 'justify-end text-right',
  center: 'justify-center text-center',
} as const;

/**
 * The same decision for a table cell that is not a flex row — a report renders
 * plain `<td>`s, and a `justify-*` class on one of those does nothing.
 */
export const TEXT_ALIGN_CLASS = {
  left: 'text-left',
  right: 'text-right',
  center: 'text-center',
} as const;

export const textAlignClass = (align: keyof typeof TEXT_ALIGN_CLASS): string =>
  TEXT_ALIGN_CLASS[align];

export const alignClassByFieldName = (
  fields: FieldMetadata[],
): Map<string, string> =>
  new Map(
    fields.map((field) => [
      field.name,
      ALIGN_CLASS[getFieldTypeDefinition(field.type).align],
    ]),
  );
