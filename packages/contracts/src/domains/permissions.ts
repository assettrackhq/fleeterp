import { z } from 'zod';

/**
 * What a role can grant, as data both sides read: the API checks these strings
 * and the role editor renders them. Modelled on Twenty's split between object
 * permissions and setting permissions.
 *
 * **Record access** is per object: `job-forms:update` lets a caller edit job
 * forms and nothing else. A role sets a default for every object and overrides
 * it object by object — the legacy system's `module.index/create/update/destroy`
 * verbs, without a row per module per verb.
 *
 * **Capabilities** are the verbs a record write cannot express: posting an
 * invoice commits money, completing a job form rewrites an asset. Each is a
 * permission of its own so it can be granted without granting the edit.
 */
export const RECORD_ACTIONS = ['read', 'create', 'update', 'delete'] as const;

export const recordActionSchema = z.enum(RECORD_ACTIONS);
export type RecordAction = z.infer<typeof recordActionSchema>;

export const RECORD_ACTION_LABELS: Record<RecordAction, string> = {
  read: 'See',
  create: 'Create',
  update: 'Edit',
  delete: 'Delete',
};

/**
 * The permission string for one action on one object's records. The colon
 * keeps it apart from a capability: `job-forms:update` is an edit,
 * `jobForm.complete` a verb.
 */
export const recordPermission = (
  objectName: string,
  action: RecordAction,
): string => `${objectName}:${action}`;

export const CAPABILITIES = {
  jobForm: {
    label: 'Job forms',
    actions: {
      changeStatus: 'Move a job form between statuses',
      readAll: 'Read every job form, not only their assignments',
      myJobs: 'Open the My jobs calendar',
      assign: 'Assign workspace members to a job form',
      complete: 'Complete a job form, writing its changes back to the asset',
      print: 'Print a job form',
      sendEmail: 'E-mail a job form to the customer',
    },
  },
  simCard: {
    label: 'SIM cards',
    actions: {
      post: 'Post and cancel SIM batches',
      sendRequest: 'E-mail activation and deactivation requests to the carrier',
    },
  },
  sales: {
    label: 'Sales',
    actions: {
      convert: 'Invoice an approved quotation or a completed job form',
      post: 'Post and cancel invoices, raise and post credit notes',
      pay: 'Record payments and mark invoices paid',
      run: 'Run subscription billing',
      sendEmail: 'E-mail quotations, invoices and credit notes to the customer',
    },
  },
  record: {
    label: 'Records',
    actions: {
      export: 'Export lists and reports to Excel or CSV',
    },
  },
  report: {
    label: 'Reports',
    actions: {
      read: 'Run reports',
      send: 'Schedule and e-mail reports',
    },
  },
  workspace: {
    label: 'Workspace',
    actions: {
      read: 'Open the workspace settings',
      update: 'Edit the company profile',
      manageMembers: 'Add members, assign their roles, deactivate them',
      manageRoles: 'Create and edit roles',
      manageCredentials: 'Manage the outbound e-mail accounts',
    },
  },
} as const;

type Capabilities = typeof CAPABILITIES;

export type Capability = {
  [TResource in keyof Capabilities]: `${TResource}.${keyof Capabilities[TResource]['actions'] & string}`;
}[keyof Capabilities];

export const ALL_CAPABILITIES = Object.entries(CAPABILITIES).flatMap(
  ([resource, { actions }]) =>
    Object.keys(actions).map((action) => `${resource}.${action}` as Capability),
);

export const capabilitySchema = z.enum(
  ALL_CAPABILITIES as [Capability, ...Capability[]],
);

/**
 * Held by every active member, whatever their roles: without the catalogue no
 * screen renders, and a member's own notifications are theirs to read and
 * clear — membership rather than a grant.
 */
export const MEMBER_PERMISSIONS = [
  'metadata.read',
  'notification.read',
] as const;

/** Anything a procedure can be gated on. */
export type Permission = Capability | (typeof MEMBER_PERMISSIONS)[number];
