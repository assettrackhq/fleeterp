import { type RecordAction, recordPermission } from '@fleeterp/contracts';
import { useSession } from './usePermission';

export type RecordPermissions = {
  canRead: boolean;
  canCreate: boolean;
  canUpdate: boolean;
  canDelete: boolean;
};

/**
 * What the caller may do with one object's records — the four buttons a list
 * or detail screen decides to draw. The server gates the same four actions per
 * object; this only spares the user a button that would be refused.
 */
export const useRecordPermissions = (objectName: string): RecordPermissions => {
  const { permissions } = useSession();
  const has = (action: RecordAction) =>
    permissions.includes(recordPermission(objectName, action));

  return {
    canRead: has('read'),
    canCreate: has('create'),
    canUpdate: has('update'),
    canDelete: has('delete'),
  };
};
