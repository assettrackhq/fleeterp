import {
  ALL_CAPABILITIES,
  MEMBER_PERMISSIONS,
  RECORD_ACTIONS,
  type RecordAction,
  recordPermission,
} from '@fleeterp/contracts';

export type RoleGrant = {
  hasFullAccess: boolean;
  permissions: readonly string[];
  recordActions: readonly RecordAction[];
  /** Object name → the actions that replace `recordActions` for it. */
  overrides: ReadonlyMap<string, readonly RecordAction[]>;
};

/**
 * What a member may do, from the roles they hold: the union of the roles, each
 * read as "its override for this object, else its default".
 *
 * Record access is spelled out per object rather than left as a default plus
 * exceptions, so that a check anywhere — a procedure gate, a button on the
 * client — is one set lookup and cannot get the precedence wrong.
 */
export const effectivePermissions = (
  roles: readonly RoleGrant[],
  objectNames: readonly string[],
): Set<string> => {
  const granted = new Set<string>(MEMBER_PERMISSIONS);

  for (const role of roles) {
    for (const capability of role.hasFullAccess
      ? ALL_CAPABILITIES
      : role.permissions) {
      granted.add(capability);
    }

    for (const objectName of objectNames) {
      const actions = role.hasFullAccess
        ? RECORD_ACTIONS
        : (role.overrides.get(objectName) ?? role.recordActions);

      for (const action of actions) {
        granted.add(recordPermission(objectName, action));
      }
    }
  }

  return granted;
};
