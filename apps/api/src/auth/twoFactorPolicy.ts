const REQUIRED_PERMISSIONS = [
  'workspace.manageCredentials',
  'workspace.manageRoles',
] as const;

/** Privileged administrators enroll before any privileged request is allowed. */
export const requiresTwoFactor = (
  permissions: ReadonlySet<string>,
  enabled: boolean | null | undefined,
) =>
  enabled !== true &&
  REQUIRED_PERMISSIONS.some((permission) => permissions.has(permission));
