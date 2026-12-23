import type { ImportObjectName } from '@fleeterp/contracts';
import { and } from 'drizzle-orm';
import { db } from '#/db/client';
import { getObject } from '#/metadata/metadataService';
import { getTable } from '#/metadata/objectRegistry';
import { scopeConditions } from '#/metadata/objectTable';
import type { AnyRow } from '#/metadata/row';

const REFERENCE_KEYS: Record<ImportObjectName, string[]> = {
  customers: ['id', 'recordNumber', 'externalRef', 'businessName'],
  assets: ['id', 'recordNumber', 'vehicleRefName', 'serialNumber', 'imei'],
  'sim-cards': ['id', 'recordNumber', 'serialNumber', 'iccid'],
};
const LOOKUP_KEYS = ['id', 'recordNumber', 'name'];

export type ReferenceIndex = Map<string, Set<string>>;
export const referenceToken = (value: unknown): string =>
  String(value ?? '')
    .trim()
    .toLowerCase();

const loadObjectReferences = async (
  workspaceId: string,
  objectName: string,
): Promise<[string, ReferenceIndex]> => {
  const object = await getObject(workspaceId, objectName);
  const rows = (await db
    .select()
    .from(getTable(object.tableName))
    .where(and(...scopeConditions(object, workspaceId)))) as AnyRow[];
  const keys =
    REFERENCE_KEYS[object.namePlural as ImportObjectName] ?? LOOKUP_KEYS;
  const index: ReferenceIndex = new Map();

  for (const row of rows) {
    for (const key of keys) {
      const token = referenceToken(row[key]);
      if (token === '') continue;
      const ids = index.get(token) ?? new Set<string>();
      ids.add(String(row.id));
      index.set(token, ids);
    }
  }
  return [object.namePlural, index];
};

export const loadReferences = async (
  workspaceId: string,
  objectNames: string[],
): Promise<Map<string, ReferenceIndex>> =>
  new Map(
    await Promise.all(
      objectNames.map((name) => loadObjectReferences(workspaceId, name)),
    ),
  );

export const loadExisting = async (
  workspaceId: string,
  objectName: ImportObjectName,
): Promise<AnyRow[]> => {
  const object = await getObject(workspaceId, objectName);
  return (await db
    .select()
    .from(getTable(object.tableName))
    .where(and(...scopeConditions(object, workspaceId)))) as AnyRow[];
};
