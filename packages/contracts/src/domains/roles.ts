import { z } from 'zod';

import { optionalText } from './optionalText';
import { capabilitySchema, recordActionSchema } from './permissions';

/**
 * A role, as the settings screen reads and writes it — Twenty's `Role` with its
 * object permissions folded in.
 *
 * `recordActions` is the default for every object; an entry in
 * `objectPermissions` replaces it for that one object, in both directions: a
 * role that may edit everything can be kept away from invoices, and one that
 * may see nothing can be let into job forms.
 */
export const objectPermissionSchema = z.object({
  objectName: z.string(),
  actions: z.array(recordActionSchema),
});

export type ObjectPermission = z.infer<typeof objectPermissionSchema>;

export const roleSchema = z.object({
  id: z.uuid(),
  key: z.string(),
  label: z.string(),
  description: z.string().nullable(),
  // The Admin role: every permission, now and after the catalogue grows. It is
  // not editable, so a workspace cannot lock itself out by editing it.
  hasFullAccess: z.boolean(),
  isEditable: z.boolean(),
  permissions: z.array(z.string()),
  recordActions: z.array(recordActionSchema),
  objectPermissions: z.array(objectPermissionSchema),
  memberCount: z.number().int(),
});

export type Role = z.infer<typeof roleSchema>;

export const roleCreateSchema = z.object({
  label: z.string().trim().min(1).max(60),
  description: optionalText(300),
});

export type RoleCreate = z.infer<typeof roleCreateSchema>;

export const roleUpdateSchema = roleCreateSchema.extend({
  roleId: z.uuid(),
  permissions: z.array(capabilitySchema),
  recordActions: z.array(recordActionSchema),
  objectPermissions: z.array(objectPermissionSchema),
});

export type RoleUpdate = z.infer<typeof roleUpdateSchema>;
