import { type ObjectMetadata, recordPermission } from '@fleeterp/contracts';
import { useMemo } from 'react';
import { useObjectCatalogue } from '../../object-metadata/hooks/useObjectCatalogue';
import { useSession } from './usePermission';

/**
 * The catalogue, less the objects the caller may not read — what a menu, a
 * search or a related list should offer. The full catalogue is still what
 * renders a field: a job form shows its customer's name to a technician who
 * cannot open the customer list.
 */
export const useReadableObjects = (): ObjectMetadata[] => {
  const catalogue = useObjectCatalogue();
  const { permissions } = useSession();

  return useMemo(() => {
    const granted = new Set(permissions);

    return catalogue.filter((object) =>
      granted.has(recordPermission(object.namePlural, 'read')),
    );
  }, [catalogue, permissions]);
};
