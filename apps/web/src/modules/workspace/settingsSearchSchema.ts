import { z } from 'zod';

export const SETTINGS_TABS = [
  'general',
  'security',
  'members',
  'roles',
] as const;

export type SettingsTab = (typeof SETTINGS_TABS)[number];

/**
 * Which part of Settings is open, and which role, in the URL — so a role's
 * editor can be linked to, and Back goes back to the list.
 */
export const settingsSearchSchema = z.object({
  tab: z.enum(SETTINGS_TABS).optional().catch(undefined),
  roleId: z.uuid().optional().catch(undefined),
});
