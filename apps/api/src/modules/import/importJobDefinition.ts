import type { ObjectDefinition } from '#/metadata/metadataService';

/** Internal job rows use the same tenant and soft-delete scope as records. */
export const importJobDefinition: ObjectDefinition = {
  id: 'import-job',
  nameSingular: 'import-job',
  namePlural: 'import-jobs',
  labelSingular: 'Import job',
  labelPlural: 'Import jobs',
  description: null,
  icon: 'Upload',
  isSystem: true,
  isActive: true,
  showInMenu: false,
  menuGroup: 'records',
  menuParent: null,
  labelIdentifierFieldName: 'fileName',
  recordNumberPattern: null,
  tableName: 'import_job',
  fields: [],
};
