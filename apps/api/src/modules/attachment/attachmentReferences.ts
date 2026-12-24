import { fileReferenceIds } from '@fleeterp/contracts';

import type { ObjectDefinition } from '#/metadata/metadataService';
import type { AnyRow } from '#/metadata/row';

/**
 * Both file field shapes refer to the same attachment resource. The write gate
 * lives here, beside storage, rather than as an ad-hoc field-type check in the
 * generic mutation service. File descriptors arrive already schema-validated;
 * only the opaque id is relevant to ownership and record scope.
 */
export const attachmentReferences = (
  object: ObjectDefinition,
  values: AnyRow,
): Set<string> => {
  const ids = new Set<string>();
  for (const field of object.fields) {
    const value = values[field.name];
    if (value === null || value === undefined) continue;
    for (const id of fileReferenceIds(field.type, value)) ids.add(id);
  }
  return ids;
};
