import type { ImportObjectName } from '@fleeterp/contracts';
import { serializeCsv } from '@fleeterp/shared';
import { getObject } from '#/metadata/metadataService';
import { IMPORT_SETTINGS } from './importColumns';

export const importTemplate = async (
  workspaceId: string,
  objectName: ImportObjectName,
) => {
  await getObject(workspaceId, objectName);
  return {
    fileName: `${objectName}-template.csv`,
    content: serializeCsv([[...IMPORT_SETTINGS[objectName].template]]),
  };
};
