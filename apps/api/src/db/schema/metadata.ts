import {
  FIELD_TYPES,
  MENU_GROUPS,
  type SELECT_OPTION_TONES,
} from '@fleeterp/contracts';
import {
  boolean,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  unique,
  uuid,
} from 'drizzle-orm/pg-core';

import { auditColumns, tenantColumns } from './_shared';

/**
 * The metadata catalogue *describes* the fixed tables below it — it does not
 * create them. Twenty runs DDL at runtime to give every workspace its own
 * custom objects; that costs roughly 3,500 files of workspace/ORM machinery and
 * buys a capability a single-vendor ERP does not need (decision D10).
 *
 * So: a new business object is a migration plus rows here. A new *select
 * option* or asset property is rows here alone, editable by an admin at
 * runtime.
 */
export const objectMetadata = pgTable(
  'object_metadata',
  {
    id: uuid().primaryKey().defaultRandom(),
    ...tenantColumns,
    // The physical table this object reads from. Not user-settable.
    tableName: text().notNull(),
    nameSingular: text().notNull(),
    // Also the URL segment: /customers, /sim-cards
    namePlural: text().notNull(),
    labelSingular: text().notNull(),
    labelPlural: text().notNull(),
    description: text(),
    icon: text().notNull().default('Table'),
    isSystem: boolean().notNull().default(false),
    isActive: boolean().notNull().default(true),
    showInMenu: boolean().notNull().default(true),
    menuGroup: text({ enum: MENU_GROUPS }).notNull().default('records'),
    // The collapsible node inside that group, by label. Null is a top-level
    // entry, which is what most objects are.
    menuParent: text(),
    labelIdentifierFieldName: text().notNull(),
    // e.g. 'TP-C{seq:6}' — generalises the per-controller numbering the legacy
    // system scatters across its codebase.
    recordNumberPattern: text(),
    ...auditColumns,
  },
  (table) => [
    unique().on(table.workspaceId, table.namePlural),
    index().on(table.workspaceId),
  ],
);

export const fieldMetadata = pgTable(
  'field_metadata',
  {
    id: uuid().primaryKey().defaultRandom(),
    ...tenantColumns,
    objectMetadataId: uuid()
      .notNull()
      .references(() => objectMetadata.id, { onDelete: 'cascade' }),
    // Column name on the object's table, and key in the record payload.
    name: text().notNull(),
    label: text().notNull(),
    description: text(),
    type: text({ enum: FIELD_TYPES }).notNull(),
    icon: text(),
    isNullable: boolean().notNull().default(true),
    isUnique: boolean().notNull().default(false),
    isSystem: boolean().notNull().default(false),
    isReadOnly: boolean().notNull().default(false),
    isSearchable: boolean().notNull().default(false),
    // Non-null for a field stored in the object's JSONB properties column
    // rather than as a real column — the asset custom-property case.
    jsonbColumn: text(),
    defaultValue: jsonb(),
    options:
      jsonb().$type<
        {
          value: string;
          label: string;
          tone: (typeof SELECT_OPTION_TONES)[number];
          position: number;
        }[]
      >(),
    relation: jsonb().$type<{
      targetObjectName: string;
      targetFieldName: string;
      onDelete: 'CASCADE' | 'SET_NULL' | 'RESTRICT';
      scope?: { sourceFieldName: string; targetFieldName: string } | null;
    }>(),
    position: integer().notNull().default(0),
    ...auditColumns,
  },
  (table) => [
    unique().on(table.objectMetadataId, table.name),
    index().on(table.workspaceId, table.objectMetadataId),
  ],
);

export const view = pgTable(
  'view',
  {
    id: uuid().primaryKey().defaultRandom(),
    ...tenantColumns,
    objectMetadataId: uuid()
      .notNull()
      .references(() => objectMetadata.id, { onDelete: 'cascade' }),
    name: text().notNull(),
    icon: text(),
    type: text({ enum: ['TABLE', 'BOARD', 'CALENDAR'] })
      .notNull()
      .default('TABLE'),
    position: integer().notNull().default(0),
    isDefault: boolean().notNull().default(false),
    // null = shared with the workspace; set = private to one member.
    ownerId: uuid(),
    filters: jsonb().notNull().default([]),
    sorts: jsonb().notNull().default([]),
    fields: jsonb().notNull().default([]),
    groupByFieldName: text(),
    ...auditColumns,
  },
  (table) => [index().on(table.workspaceId, table.objectMetadataId)],
);
