import type { FieldType } from '@fleeterp/contracts';
import type { ComponentType } from 'react';

import { AddressFieldDisplay } from './display/AddressFieldDisplay';
import { BooleanFieldDisplay } from './display/BooleanFieldDisplay';
import { CurrencyFieldDisplay } from './display/CurrencyFieldDisplay';
import { DateFieldDisplay } from './display/DateFieldDisplay';
import { EmailFieldDisplay } from './display/EmailFieldDisplay';
import { FilesFieldDisplay } from './display/FilesFieldDisplay';
import { IdentifierFieldDisplay } from './display/IdentifierFieldDisplay';
import { JsonFieldDisplay } from './display/JsonFieldDisplay';
import { LinkFieldDisplay } from './display/LinkFieldDisplay';
import { LongTextFieldDisplay } from './display/LongTextFieldDisplay';
import { MonthFieldDisplay } from './display/MonthFieldDisplay';
import { MultiSelectFieldDisplay } from './display/MultiSelectFieldDisplay';
import { NumberFieldDisplay } from './display/NumberFieldDisplay';
import { PhoneFieldDisplay } from './display/PhoneFieldDisplay';
import { RelationToManyFieldDisplay } from './display/RelationToManyFieldDisplay';
import { RelationToOneFieldDisplay } from './display/RelationToOneFieldDisplay';
import { SelectFieldDisplay } from './display/SelectFieldDisplay';
import { SignatureFieldDisplay } from './display/SignatureFieldDisplay';
import { TextFieldDisplay } from './display/TextFieldDisplay';
import { AddressFieldInput } from './input/AddressFieldInput';
import { BooleanFieldInput } from './input/BooleanFieldInput';
import { CurrencyFieldInput } from './input/CurrencyFieldInput';
import { DateFieldInput } from './input/DateFieldInput';
import { FilesFieldInput } from './input/FilesFieldInput';
import { JsonFieldInput } from './input/JsonFieldInput';
import { LongTextFieldInput } from './input/LongTextFieldInput';
import { MonthFieldInput } from './input/MonthFieldInput';
import { MultiSelectFieldInput } from './input/MultiSelectFieldInput';
import { NumberFieldInput } from './input/NumberFieldInput';
import { RelationToManyFieldInput } from './input/RelationToManyFieldInput';
import { RelationToOneFieldInput } from './input/RelationToOneFieldInput';
import { SelectFieldInput } from './input/SelectFieldInput';
import { SignatureFieldInput } from './input/SignatureFieldInput';
import { TextFieldInput } from './input/TextFieldInput';
import type { FieldDisplayProps, FieldInputProps } from './types';

/**
 * The registry is the whole point of the metadata engine: the table, the detail
 * page, the filter bar, the import wizard and the print view all look a field
 * up here instead of switching on its type themselves.
 *
 * Adding a field type is four edits — FIELD_TYPES, FIELD_VALUE_SCHEMAS,
 * FILTER_OPERATORS_BY_FIELD_TYPE, and one entry below — and the `satisfies`
 * clause makes the compiler name every one you forget.
 *
 * Never write `if (field.type === …)` outside this folder. If you want to, the
 * registry is missing a capability; add the capability.
 */
export type FieldTypeDefinition = {
  Display: ComponentType<FieldDisplayProps>;
  Input: ComponentType<FieldInputProps>;
  // Table column sizing hint, in px.
  defaultColumnWidth: number;
  // Can this be edited in a table cell, or does it need a dedicated surface?
  supportsInlineEdit: boolean;
  /**
   * Does the Input replace the Display on a detail page, rather than appearing
   * when the field is clicked?
   *
   * True for the file types: a list of attachments with an "Attach" button is
   * already the right thing to look at, and hiding it behind an edit toggle
   * means clicking a file to open it starts an edit instead. Their Inputs also
   * commit whole values rather than keystrokes, so there is no draft to hold.
   */
  rendersInPlace: boolean;
  align: 'left' | 'right' | 'center';
  // How much of a two-column form the Input needs. A single-line control shares
  // a row; an address block or a JSON editor does not.
  formSpan: 'single' | 'full';
  // Can a board group its columns by this field? It needs a closed, known set
  // of values to make columns from.
  //
  // note: SELECT only for now. BOOLEAN would give a two-column board and is the
  // obvious next one, once the board stops reading `field.options` directly.
  supportsGrouping: boolean;
};

export const FIELD_TYPE_REGISTRY = {
  TEXT: {
    Display: TextFieldDisplay,
    Input: TextFieldInput,
    defaultColumnWidth: 200,
    supportsInlineEdit: true,
    rendersInPlace: false,
    align: 'left',
    formSpan: 'single',
    supportsGrouping: false,
  },
  LONG_TEXT: {
    Display: LongTextFieldDisplay,
    Input: LongTextFieldInput,
    defaultColumnWidth: 300,
    supportsInlineEdit: true,
    rendersInPlace: false,
    align: 'left',
    formSpan: 'full',
    supportsGrouping: false,
  },
  NUMBER: {
    Display: NumberFieldDisplay,
    Input: NumberFieldInput,
    defaultColumnWidth: 120,
    supportsInlineEdit: true,
    rendersInPlace: false,
    align: 'right',
    formSpan: 'single',
    supportsGrouping: false,
  },
  CURRENCY: {
    Display: CurrencyFieldDisplay,
    Input: CurrencyFieldInput,
    defaultColumnWidth: 140,
    supportsInlineEdit: true,
    rendersInPlace: false,
    align: 'right',
    formSpan: 'single',
    supportsGrouping: false,
  },
  BOOLEAN: {
    Display: BooleanFieldDisplay,
    Input: BooleanFieldInput,
    defaultColumnWidth: 90,
    supportsInlineEdit: true,
    rendersInPlace: false,
    align: 'center',
    formSpan: 'single',
    supportsGrouping: false,
  },
  DATE: {
    Display: DateFieldDisplay,
    Input: DateFieldInput,
    defaultColumnWidth: 130,
    supportsInlineEdit: true,
    rendersInPlace: false,
    align: 'left',
    formSpan: 'single',
    supportsGrouping: false,
  },
  DATE_TIME: {
    Display: DateFieldDisplay,
    Input: DateFieldInput,
    defaultColumnWidth: 170,
    supportsInlineEdit: true,
    rendersInPlace: false,
    align: 'left',
    formSpan: 'single',
    supportsGrouping: false,
  },
  MONTH: {
    Display: MonthFieldDisplay,
    Input: MonthFieldInput,
    defaultColumnWidth: 120,
    supportsInlineEdit: true,
    rendersInPlace: false,
    align: 'left',
    formSpan: 'single',
    supportsGrouping: false,
  },
  SELECT: {
    Display: SelectFieldDisplay,
    Input: SelectFieldInput,
    defaultColumnWidth: 150,
    supportsInlineEdit: true,
    rendersInPlace: false,
    align: 'left',
    formSpan: 'single',
    supportsGrouping: true,
  },
  MULTI_SELECT: {
    Display: MultiSelectFieldDisplay,
    Input: MultiSelectFieldInput,
    defaultColumnWidth: 220,
    supportsInlineEdit: true,
    rendersInPlace: false,
    align: 'left',
    formSpan: 'full',
    supportsGrouping: false,
  },
  EMAIL: {
    Display: EmailFieldDisplay,
    Input: TextFieldInput,
    defaultColumnWidth: 240,
    supportsInlineEdit: true,
    rendersInPlace: false,
    align: 'left',
    formSpan: 'single',
    supportsGrouping: false,
  },
  PHONE: {
    Display: PhoneFieldDisplay,
    Input: TextFieldInput,
    defaultColumnWidth: 150,
    supportsInlineEdit: true,
    rendersInPlace: false,
    align: 'left',
    formSpan: 'single',
    supportsGrouping: false,
  },
  LINK: {
    Display: LinkFieldDisplay,
    Input: TextFieldInput,
    defaultColumnWidth: 220,
    supportsInlineEdit: true,
    rendersInPlace: false,
    align: 'left',
    formSpan: 'single',
    supportsGrouping: false,
  },
  UUID: {
    Display: IdentifierFieldDisplay,
    Input: TextFieldInput,
    defaultColumnWidth: 300,
    supportsInlineEdit: false,
    rendersInPlace: false,
    align: 'left',
    formSpan: 'single',
    supportsGrouping: false,
  },
  // Device and SIM identifiers are their own types so their validation lives in
  // one place instead of being re-implemented per form, as it is in the legacy
  // system.
  IMEI: {
    Display: IdentifierFieldDisplay,
    Input: TextFieldInput,
    defaultColumnWidth: 170,
    supportsInlineEdit: true,
    rendersInPlace: false,
    align: 'left',
    formSpan: 'single',
    supportsGrouping: false,
  },
  MSISDN: {
    Display: IdentifierFieldDisplay,
    Input: TextFieldInput,
    defaultColumnWidth: 150,
    supportsInlineEdit: true,
    rendersInPlace: false,
    align: 'left',
    formSpan: 'single',
    supportsGrouping: false,
  },
  RELATION_TO_ONE: {
    Display: RelationToOneFieldDisplay,
    Input: RelationToOneFieldInput,
    defaultColumnWidth: 200,
    supportsInlineEdit: true,
    rendersInPlace: false,
    align: 'left',
    formSpan: 'single',
    supportsGrouping: false,
  },
  RELATION_TO_MANY: {
    Display: RelationToManyFieldDisplay,
    Input: RelationToManyFieldInput,
    defaultColumnWidth: 220,
    supportsInlineEdit: false,
    rendersInPlace: false,
    align: 'left',
    formSpan: 'full',
    supportsGrouping: false,
  },
  FILES: {
    Display: FilesFieldDisplay,
    Input: FilesFieldInput,
    defaultColumnWidth: 100,
    supportsInlineEdit: false,
    rendersInPlace: true,
    align: 'center',
    formSpan: 'full',
    supportsGrouping: false,
  },
  SIGNATURE: {
    Display: SignatureFieldDisplay,
    Input: SignatureFieldInput,
    defaultColumnWidth: 170,
    supportsInlineEdit: false,
    rendersInPlace: true,
    align: 'left',
    formSpan: 'full',
    supportsGrouping: false,
  },
  ADDRESS: {
    Display: AddressFieldDisplay,
    Input: AddressFieldInput,
    defaultColumnWidth: 280,
    supportsInlineEdit: false,
    rendersInPlace: false,
    align: 'left',
    formSpan: 'full',
    supportsGrouping: false,
  },
  JSON: {
    Display: JsonFieldDisplay,
    Input: JsonFieldInput,
    defaultColumnWidth: 240,
    supportsInlineEdit: false,
    rendersInPlace: false,
    align: 'left',
    formSpan: 'full',
    supportsGrouping: false,
  },
} as const satisfies Record<FieldType, FieldTypeDefinition>;

export const getFieldTypeDefinition = (type: FieldType): FieldTypeDefinition =>
  FIELD_TYPE_REGISTRY[type];
