import type { FieldType } from './FieldType';
import { fileValueSchema } from './valueSchemas';

/** Attachment ids are the only server-owned part of an uploaded file reference. */
export const fileReferenceIds = (
  fieldType: FieldType,
  value: unknown,
): string[] => {
  if (fieldType !== 'FILES' && fieldType !== 'SIGNATURE') return [];
  const candidates =
    fieldType === 'FILES' && Array.isArray(value) ? value : [value];

  const ids = new Set<string>();
  for (const candidate of candidates) {
    const parsed = fileValueSchema.safeParse(candidate);
    if (parsed.success) ids.add(parsed.data.id);
  }
  return [...ids];
};
