import { Suspense } from 'react';
import { Skeleton } from '@/ui/data-display/skeleton';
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
      <Suspense fallback={<Skeleton className="h-96 w-full" />}>
        <CompanyProfileForm canEdit={canEdit} />
      </Suspense>

      <Suspense fallback={<Skeleton className="h-72 w-full" />}>
        <DocumentSettingsForm canEdit={canEdit} />
      </Suspense>

      <Suspense fallback={<Skeleton className="h-96 w-full" />}>
        <PaymentReminderSettingsForm canEdit={canEdit} />
      </Suspense>

      {canManageCredentials && (
        <Suspense fallback={<Skeleton className="h-72 w-full" />}>
          <EmailAccountsPanel />
        </Suspense>
      )}

      <MasterDataPanel />

      <AppearancePanel />
    </>
  );
};
