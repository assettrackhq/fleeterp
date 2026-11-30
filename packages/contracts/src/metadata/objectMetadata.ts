import { z } from 'zod';
import { FIELD_TYPES } from '../field-types/FieldType';

/**
 * Semantic tokens, not CSS classes. The client maps a tone to a colour in
 * exactly one file (`ui/data-display/toneBadge.tsx`).
 *
 * Eight rather than the usual success/warning/error triple because an ERP
 * status is not a verdict: a job form that is `programmed` is neither
 * succeeding nor failing, and an asset that is `inactive` is not an error.
 */
export const SELECT_OPTION_TONES = [
  'active',
  'inactive',
  'pending',
  'progress',
  'done',
  'danger',
  'archived',
  'neutral',
] as const;

export type SelectOptionTone = (typeof SELECT_OPTION_TONES)[number];

export const selectOptionSchema = z.object({
  value: z.string(),
  label: z.string(),
  tone: z.enum(SELECT_OPTION_TONES),
  position: z.number().int(),
});

/**
 * Where an object surfaces. `records` is the sidebar — the screens someone opens
 * all day. `masterData` is the set of lookup catalogues — asset names,
 * locations, SIM providers — that operational records point at; those are
 * written a handful of times a year and read constantly through the records
 * that reference them, so they live in Settings rather than costing a permanent
 * row in the menu. Both still have an ordinary list screen and URL.
 */
export const MENU_GROUPS = ['records', 'masterData'] as const;

export type MenuGroup = (typeof MENU_GROUPS)[number];

export const relationScopeSchema = z.object({
  sourceFieldName: z.string(),
  targetFieldName: z.string(),
});

export const fieldMetadataSchema = z.object({
  id: z.uuid(),
  objectMetadataId: z.uuid(),
  // Column name in the database and key in the record payload.
  name: z.string().regex(/^[a-z][a-zA-Z0-9]*$/),
  label: z.string(),
  description: z.string().nullable(),
  type: z.enum(FIELD_TYPES),
  icon: z.string().nullable(),
  isNullable: z.boolean(),
  isUnique: z.boolean(),
  isSystem: z.boolean(),
  isReadOnly: z.boolean(),
  // Whether free-text search on the list screen looks at this field. Search is
  // therefore a metadata decision, not a hardcoded list of column names.
  isSearchable: z.boolean(),
  defaultValue: z.unknown().nullable(),
  // SELECT / MULTI_SELECT only.
  options: z.array(selectOptionSchema).nullable(),
  // RELATION_* only.
  relation: z
    .object({
      targetObjectName: z.string(),
      targetFieldName: z.string(),
      onDelete: z.enum(['CASCADE', 'SET_NULL', 'RESTRICT']),
      /**
       * Narrows the picker to the rows that belong with a sibling field's
       * value: a customer's divisions, a provider's SIM types, a customer's
       * assets on a job form.
       *
       * `sourceFieldName` is the field on the record being edited;
       * `targetFieldName` the column on the target that has to equal it. Null
       * means every row of the target object is offered.
       *
       * It is a picker constraint, not an integrity rule — the database does
       * not enforce the pairing, and a record written through the API with a
       * mismatched pair is accepted.
       */
      scope: relationScopeSchema.nullable().default(null),
    })
    .nullable(),
  position: z.number().int(),
});

export const objectMetadataSchema = z.object({
  id: z.uuid(),
  // Used in URLs: /customers, /assets, /job-forms
  nameSingular: z.string(),
  namePlural: z.string(),
  labelSingular: z.string(),
  labelPlural: z.string(),
  description: z.string().nullable(),
  icon: z.string(),
  isSystem: z.boolean(),
  isActive: z.boolean(),
  // A child object — a customer's contacts — is reached through its parent's
  // detail page, not from the sidebar. It is still a first-class object: it has
  // a list screen, a URL and an API, it just does not need a menu entry.
  showInMenu: z.boolean(),
  menuGroup: z.enum(MENU_GROUPS),
  /**
   * The label of the collapsible menu node this object sits under, or null for
   * a top-level entry. Four SIM screens in a row is a sidebar nobody can scan;
   * which ones belong together is a property of the object, not a branch in the
   * component that draws the menu.
   */
  menuParent: z.string().nullable(),
  // Which field renders as the record's title in chips, pickers and headers.
  labelIdentifierFieldName: z.string(),
  // Human-readable record number pattern, e.g. "TP-C{seq:6}".
  recordNumberPattern: z.string().nullable(),
  fields: z.array(fieldMetadataSchema),
});

export type RelationScope = z.infer<typeof relationScopeSchema>;
export type SelectOption = z.infer<typeof selectOptionSchema>;
export type FieldMetadata = z.infer<typeof fieldMetadataSchema>;
export type ObjectMetadata = z.infer<typeof objectMetadataSchema>;
