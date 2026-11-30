import {
  type Capability,
  RECORD_ACTIONS,
  type RecordAction,
  type Role,
  type RoleUpdate,
} from '@fleeterp/contracts';

/**
 * The role editor's working copy. Overrides are keyed by object and hold the
 * whole action set for it, exactly as the server stores them, so saving is a
 * straight copy and the matrix never has to guess what "inherited" meant.
 */
export type RoleDraft = {
  label: string;
  description: string | null;
  permissions: Capability[];
  recordActions: RecordAction[];
  overrides: Record<string, RecordAction[]>;
};

export const toDraft = (role: Role): RoleDraft => ({
  label: role.label,
  description: role.description,
  permissions: role.permissions as Capability[],
  recordActions: role.recordActions,
  overrides: Object.fromEntries(
    role.objectPermissions.map(({ objectName, actions }) => [
      objectName,
      actions,
    ]),
  ),
});

export const toUpdate = (roleId: string, draft: RoleDraft): RoleUpdate => ({
  roleId,
  label: draft.label,
  description: draft.description,
  permissions: draft.permissions,
  recordActions: draft.recordActions,
  objectPermissions: Object.entries(draft.overrides).map(
    ([objectName, actions]) => ({ objectName, actions }),
  ),
});

export const effectiveActions = (
  draft: RoleDraft,
  objectName: string,
): RecordAction[] => draft.overrides[objectName] ?? draft.recordActions;

/**
 * One box ticked or cleared, with the one dependency the matrix enforces:
 * nothing can be done to a record that cannot be seen, so clearing *See*
 * clears the row and ticking anything else ticks *See*.
 */
const toggle = (
  actions: readonly RecordAction[],
  action: RecordAction,
  isOn: boolean,
): RecordAction[] => {
  if (!isOn) {
    return action === 'read'
      ? []
      : actions.filter((candidate) => candidate !== action);
  }

  const next = new Set([...actions, action, 'read' as const]);

  return RECORD_ACTIONS.filter((candidate) => next.has(candidate));
};

const sameActions = (a: readonly RecordAction[], b: readonly RecordAction[]) =>
  a.length === b.length && a.every((action) => b.includes(action));

/** An override identical to the default is no override: it is dropped. */
const normalise = (draft: RoleDraft): RoleDraft => ({
  ...draft,
  overrides: Object.fromEntries(
    Object.entries(draft.overrides).filter(
      ([, actions]) => !sameActions(actions, draft.recordActions),
    ),
  ),
});

export const toggleDefaultAction = (
  draft: RoleDraft,
  action: RecordAction,
  isOn: boolean,
): RoleDraft =>
  normalise({
    ...draft,
    recordActions: toggle(draft.recordActions, action, isOn),
  });

export const toggleObjectAction = (
  draft: RoleDraft,
  objectName: string,
  action: RecordAction,
  isOn: boolean,
): RoleDraft =>
  normalise({
    ...draft,
    overrides: {
      ...draft.overrides,
      [objectName]: toggle(effectiveActions(draft, objectName), action, isOn),
    },
  });

export const resetObject = (
  draft: RoleDraft,
  objectName: string,
): RoleDraft => {
  const { [objectName]: _removed, ...overrides } = draft.overrides;

  return { ...draft, overrides };
};

export const toggleCapability = (
  draft: RoleDraft,
  capability: Capability,
  isOn: boolean,
): RoleDraft => ({
  ...draft,
  permissions: isOn
    ? [...new Set([...draft.permissions, capability])]
    : draft.permissions.filter((candidate) => candidate !== capability),
});
