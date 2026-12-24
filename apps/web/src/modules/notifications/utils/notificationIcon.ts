import type { NotificationKind } from '@fleeterp/contracts';
import {
  ClipboardCheckIcon,
  type LucideIcon,
  MailWarningIcon,
  ReceiptTextIcon,
} from 'lucide-react';

/**
 * How each kind of notification looks. The server sends only the kind, so a
 * kind added there does not compile here until it has an icon.
 */
export const NOTIFICATION_ICON: Record<NotificationKind, LucideIcon> = {
  jobFormAssigned: ClipboardCheckIcon,
  jobFormCompleted: ClipboardCheckIcon,
  invoicesRaised: ReceiptTextIcon,
  mailFailed: MailWarningIcon,
};
