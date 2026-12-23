import type { Permission } from '@fleeterp/contracts';
import { useSession } from '../../permissions/hooks/usePermission';
import type { SettingsTab } from '../settingsSearchSchema';

const TABS: { tab: SettingsTab; label: string; permission: Permission }[] = [
  { tab: 'general', label: 'General', permission: 'workspace.read' },
  { tab: 'security', label: 'Security', permission: 'metadata.read' },
  { tab: 'members', label: 'Members', permission: 'workspace.manageMembers' },
  { tab: 'roles', label: 'Roles', permission: 'workspace.manageRoles' },
];

/** The tabs this caller may open, in order; the first is where Settings lands. */
export const useSettingsTabs = () => {
  const { permissions } = useSession();

  return TABS.filter(({ permission }) => permissions.includes(permission));
};
