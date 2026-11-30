import type { FieldMetadata, ObjectMetadata } from '@fleeterp/contracts';
import { useReadableObjects } from '../../../permissions/hooks/useReadableObjects';

export type InverseRelation = {
  // The object holding the relation field — assets, for a customer.
  object: ObjectMetadata;
  field: FieldMetadata;
  // What the panel is called. Usually the object's plural label — but a job
  // form points at an asset twice, and a customer points at a customer, so the
  // field has to be named whenever the object alone does not say which list
  // this is.
  label: string;
  /**
   * The records exist only as part of this one — a document's lines, a
   * product's level prices. The catalogue says so already: deleting the parent
   * cascades to them. Owned records are edited in place on the parent's page;
   * the rest are a preview that links out.
   */
  isOwned: boolean;
};

/**
 * Which records point at this one.
 *
 * Only the owning side is stored in metadata (`assets.customerId` names its
 * target), so the inverse is derived by scanning the catalogue rather than
 * duplicated as a second field. A new object that references customers appears
 * on the customer page the moment its metadata row exists.
 */
export const useInverseRelations = (
  object: ObjectMetadata,
): InverseRelation[] => {
  // Only lists the caller could open: a panel that can only say "forbidden" is
  // noise on someone else's record.
  const catalogue = useReadableObjects();

  return catalogue.flatMap((candidate) => {
    const fields = candidate.fields.filter(
      (field) =>
        field.relation !== null &&
        field.relation.targetObjectName === object.namePlural,
    );

    const isAmbiguous =
      fields.length > 1 || candidate.namePlural === object.namePlural;

    return fields.map((field) => ({
      object: candidate,
      field,
      label: isAmbiguous
        ? `${candidate.labelPlural} · ${field.label}`
        : candidate.labelPlural,
      isOwned: field.relation?.onDelete === 'CASCADE',
    }));
  });
};
