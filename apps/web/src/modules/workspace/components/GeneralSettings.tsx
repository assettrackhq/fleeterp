import { Suspense } from 'react';
import { SettingsSectionSkeleton } from '@/ui/layout/settingsSectionSkeleton';
import { usePermission } from '../../permissions/hooks/usePermission';
import { AppearancePanel } from './AppearancePanel';
import { CompanyProfileForm } from './CompanyProfileForm';
import { DocumentSettingsForm } from './DocumentSettingsForm';
import { EmailAccountsPanel } from './EmailAccountsPanel';
import { MasterDataPanel } from './MasterDataPanel';
import { PaymentReminderSettingsForm } from './PaymentReminderSettingsForm';

/**
 * The company profile, what its printed documents say, the accounts the
 * system sends mail from, the lookup lists behind every record, and how this
 * browser draws them — the v2 "My Company".
 *
 * Both permission checks below hide a section the server would refuse anyway.
 * That order matters: hiding a section is presentation, the server's refusal is
 * the control.
 */
export const GeneralSettings = () => {
  const canEdit = usePermission('workspace.update');
  const canManageCredentials = usePermission('workspace.manageCredentials');

  return (
    <>
      <Suspense fallback={<SettingsSectionSkeleton />}>
        <CompanyProfileForm canEdit={canEdit} />
      </Suspense>

      <Suspense fallback={<SettingsSectionSkeleton fieldCount={4} />}>
        <DocumentSettingsForm canEdit={canEdit} />
      </Suspense>

      <Suspense fallback={<SettingsSectionSkeleton />}>
        <PaymentReminderSettingsForm canEdit={canEdit} />
      </Suspense>

      {canManageCredentials && (
        <Suspense fallback={<SettingsSectionSkeleton fieldCount={4} />}>
          <EmailAccountsPanel />
        </Suspense>
      )}

      <MasterDataPanel />

      <AppearancePanel />
    </>
  );
};
