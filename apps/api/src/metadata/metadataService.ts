import type { FieldMetadata, ObjectMetadata } from '@fleeterp/contracts';
import { ORPCError } from '@orpc/server';
import { and, asc, eq, isNull } from 'drizzle-orm';

import { db } from '#/db/client';
import { fieldMetadata, objectMetadata } from '#/db/schema/metadata';
import { cachedForRequest } from '#/lib/requestCache';

export type ObjectDefinition = ObjectMetadata & {
  // The physical table, which the client never sees.
  tableName: string;
};

const toFieldMetadata = (
  row: typeof fieldMetadata.$inferSelect,
): FieldMetadata => ({
  id: row.id,
  objectMetadataId: row.objectMetadataId,
  name: row.name,
  label: row.label,
  description: row.description,
  type: row.type,
  icon: row.icon,
  isNullable: row.isNullable,
  isUnique: row.isUnique,
  isSystem: row.isSystem,
  isReadOnly: row.isReadOnly,
  isSearchable: row.isSearchable,
  defaultValue: row.defaultValue ?? null,
  options: row.options ?? null,
  relation:
    row.relation === null
      ? null
      : { ...row.relation, scope: row.relation.scope ?? null },
  position: row.position,
});

/**
 * The catalogue. Every list screen, picker, form and export starts here.
 *
 * It is read per workspace and per request — and only once per request, which
 * is what `cachedForRequest` is for: answering a single list means resolving
 * the object, then the target object of every relation field it renders, and
 * without the memo that is five or ten identical pairs of queries. Nothing
 * survives the request, so an administrator's edit to a select option is
 * visible on the next one rather than when something expires.
 */
export const listObjects = (workspaceId: string): Promise<ObjectDefinition[]> =>
  cachedForRequest(`catalogue:${workspaceId}`, () => loadObjects(workspaceId));

const loadObjects = async (
  workspaceId: string,
): Promise<ObjectDefinition[]> => {
  const objects = await db
    .select()
    .from(objectMetadata)
    .where(
      and(
        eq(objectMetadata.workspaceId, workspaceId),
        eq(objectMetadata.isActive, true),
        isNull(objectMetadata.deletedAt),
      ),
    )
    .orderBy(asc(objectMetadata.labelPlural));

  const fields = await db
    .select()
    .from(fieldMetadata)
    .where(
      and(
        eq(fieldMetadata.workspaceId, workspaceId),
        isNull(fieldMetadata.deletedAt),
      ),
    )
    .orderBy(asc(fieldMetadata.position));

  return objects.map((object) => ({
    id: object.id,
    nameSingular: object.nameSingular,
    namePlural: object.namePlural,
    labelSingular: object.labelSingular,
    labelPlural: object.labelPlural,
    description: object.description,
    icon: object.icon,
    isSystem: object.isSystem,
    isActive: object.isActive,
    showInMenu: object.showInMenu,
    menuGroup: object.menuGroup,
    menuParent: object.menuParent,
    labelIdentifierFieldName: object.labelIdentifierFieldName,
    recordNumberPattern: object.recordNumberPattern,
    tableName: object.tableName,
    fields: fields
      .filter((field) => field.objectMetadataId === object.id)
      .map(toFieldMetadata),
  }));
};

/**
 * Objects are addressed by their plural name, which is also the URL segment —
 * `/customers` and `objectName: 'customers'` are the same string, so a link and
 * an API call can never drift apart.
 */
export const getObject = async (
  workspaceId: string,
  objectName: string,
): Promise<ObjectDefinition> => {
  const objects = await listObjects(workspaceId);
  const object = objects.find(
    (candidate) =>
      candidate.namePlural === objectName ||
      candidate.nameSingular === objectName,
  );

  if (object === undefined) {
    throw new ORPCError('NOT_FOUND', {
      message: `Unknown object "${objectName}"`,
    });
  }

  return object;
};

export const getField = (
  object: ObjectDefinition,
  fieldName: string,
): FieldMetadata => {
  const field = object.fields.find((candidate) => candidate.name === fieldName);

  if (field === undefined) {
    throw new ORPCError('BAD_REQUEST', {
      message: `Unknown field "${fieldName}" on ${object.namePlural}`,
    });
  }

  return field;
};
