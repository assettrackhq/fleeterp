import { RECORD_ACTIONS } from '@fleeterp/contracts';
import { sql } from 'drizzle-orm';
import {
  boolean,
  pgTable,
  text,
  unique,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';

import { auditColumns, liveRows, tenantColumns } from './_shared';
import { objectMetadata } from './metadata';

/**
 * A workspace's roles — Twenty's `role` table, in this schema's conventions.
 *
 * A member holds roles by `key` (Better Auth's `member.role`, comma-separated),
 * so a key never changes once written: the label is what a person renames.
 *
 * The legacy system granted every permission to each user by hand and kept the
 * role as a label. Here the grant lives on
 * the role, and a person who needs more than their colleagues holds a second
 * role rather than a private list.
 */
export const role = pgTable(
  'role',
  {
    id: uuid().primaryKey().defaultRandom(),
    ...tenantColumns,
    key: text().notNull(),
    label: text().notNull(),
    description: text(),
    // Every permission, including ones added to the catalogue after the role
    // was saved. Only the seeded Admin role has it, and it is not editable.
    hasFullAccess: boolean().notNull().default(false),
    isEditable: boolean().notNull().default(true),
    // Capability strings, checked against the catalogue on write.
    permissions: text().array().notNull().default(sql`'{}'::text[]`),
    // The record actions allowed on every object without an override below.
    recordActions: text({ enum: RECORD_ACTIONS })
      .array()
      .notNull()
      .default(sql`'{}'::text[]`),
    ...auditColumns,
  },
  (table) => [uniqueIndex().on(table.workspaceId, table.key).where(liveRows)],
);

/**
 * One object on which a role departs from its default — the whole set of
 * actions for that object, so an override can take access away as well as
 * grant it.
 */
export const roleObjectPermission = pgTable(
  'role_object_permission',
  {
    id: uuid().primaryKey().defaultRandom(),
    ...tenantColumns,
    roleId: uuid()
      .notNull()
      .references(() => role.id, { onDelete: 'cascade' }),
    objectMetadataId: uuid()
      .notNull()
      .references(() => objectMetadata.id, { onDelete: 'cascade' }),
    actions: text({ enum: RECORD_ACTIONS }).array().notNull(),
  },
  (table) => [unique().on(table.roleId, table.objectMetadataId)],
);
