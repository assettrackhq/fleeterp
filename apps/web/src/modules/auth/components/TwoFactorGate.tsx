import { useSession } from '@/modules/permissions/hooks/usePermission';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/ui/overlay/dialog';
import { TwoFactorSetup } from './TwoFactorSetup';

/** An existing or newly assigned administrator session cannot skip enrollment. */
export const TwoFactorGate = () => {
  const { user } = useSession();

  if (user.requiresTwoFactor !== true) return null;

  return (
    <Dialog onOpenChange={() => undefined} open>
      <DialogContent hasClose={false}>
        <DialogHeader>
          <DialogTitle>Set up two-factor authentication</DialogTitle>
          <DialogDescription>
            This security step is required for your administrator role.
          </DialogDescription>
        </DialogHeader>
        <TwoFactorSetup required />
      </DialogContent>
    </Dialog>
  );
};
