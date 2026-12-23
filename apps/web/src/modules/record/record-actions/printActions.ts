import {
  PRINTABLE_OBJECTS,
  type PrintableObjectName,
  printPath,
  recordPermission,
} from '@fleeterp/contracts';
import { MailIcon, PrinterIcon } from 'lucide-react';

import { apiUrl } from '@/lib/apiUrl';
import { EmailDocumentDialog } from './components/EmailDocumentDialog';
import type { ObjectAction } from './objectActions';

const printActionsFor = (objectName: PrintableObjectName): ObjectAction[] => {
  const { printPermission, emailPermission } = PRINTABLE_OBJECTS[objectName];

  return [
    {
      key: 'print',
      label: 'Print',
      icon: PrinterIcon,
      // Reading the record is enough unless printing is a verb of its own.
      permission: printPermission ?? recordPermission(objectName, 'read'),
      variant: 'outline',
      isAvailable: () => true,
      href: (recordId) => apiUrl(printPath(objectName, recordId)),
    },
    {
      key: 'email',
      label: 'E-mail',
      icon: MailIcon,
      permission: emailPermission,
      variant: 'outline',
      isAvailable: () => true,
      Dialog: EmailDocumentDialog,
    },
  ];
};

/**
 * Print and E-mail on every object with a printed form — the list is the
 * contract's, so the buttons appear on exactly the objects the server renders.
 */
export const PRINT_ACTIONS: Record<string, ObjectAction[]> = Object.fromEntries(
  (Object.keys(PRINTABLE_OBJECTS) as PrintableObjectName[]).map(
    (objectName) => [objectName, printActionsFor(objectName)],
  ),
);
