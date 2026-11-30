import { ORPCError } from '@orpc/server';

import { getObject } from '#/metadata/metadataService';
import { getTable } from '#/metadata/objectRegistry';
import {
  lockNumbering,
  reserveRecordNumbers,
  type Tx,
} from '#/metadata/recordNumbering';

export const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Record numbers for the rows an action creates.
 *
 * Every action in this module raises a document and its lines in one
 * transaction, so both take a block of numbers under the same advisory lock
 * the generic write path uses — an action that numbered rows outside it would
 * be the one writer able to collide with every other.
 */
const reserve = async (
  tx: Tx,
  workspaceId: string,
  objectName: string,
  count: number,
): Promise<string[]> => {
  const object = await getObject(workspaceId, objectName);

  await lockNumbering(tx, workspaceId, object.tableName);

  const numbers = await reserveRecordNumbers(
    tx,
    object,
    getTable(object.tableName),
    workspaceId,
    count,
  );

  if (numbers === undefined) {
    throw new ORPCError('INTERNAL_SERVER_ERROR', {
      message: `${object.labelSingular} has no record number pattern`,
    });
  }

  return numbers;
};

export const numberLines = reserve;

export const reserveOne = async (
  tx: Tx,
  workspaceId: string,
  objectName: string,
): Promise<string> => {
  const [number] = await reserve(tx, workspaceId, objectName, 1);

  if (number === undefined) {
    throw new ORPCError('INTERNAL_SERVER_ERROR', {
      message: 'Numbering returned nothing',
    });
  }

  return number;
};
