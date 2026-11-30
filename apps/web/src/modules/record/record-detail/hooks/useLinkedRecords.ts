import type { FieldMetadata, ObjectMetadata } from '@fleeterp/contracts';
import { asRelationChip } from '@/modules/field/utils/valueGuards';
import { useReadableObjects } from '../../../permissions/hooks/useReadableObjects';

export type LinkedRecord = {
  field: FieldMetadata;
  object: ObjectMetadata;
  recordId: string;
  label: string;
};

/**
 * The operational records this one points at — an invoice's customer, the
 * quotation it was converted from, a job form's assets — each worth a card of
 * its own on the page.
 *
 * A master-data lookup is not: "Level 3" or "Atrack AL300" is all there is to
 * say about it, and the chip in the field list already says it. So the line is
 * the target's `menuGroup`, which the catalogue sets for the sidebar anyway.
 */
export const useLinkedRecords = (
  object: ObjectMetadata,
  record: Record<string, unknown>,
): LinkedRecord[] => {
  const readable = useReadableObjects();

  return object.fields.flatMap((field) => {
    const target = readable.find(
      (candidate) =>
        candidate.namePlural === field.relation?.targetObjectName &&
        candidate.menuGroup === 'records',
    );
    const chip = asRelationChip(record[field.name]);

    return target === undefined || chip === null
      ? []
      : [{ field, object: target, recordId: chip.id, label: chip.label }];
  });
};
