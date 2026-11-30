import { z } from 'zod';

import type { Capability } from './permissions';
import type { EmailAccountType } from './workspace';

type Printable = {
  // The SMTP account the document is e-mailed through.
  emailAccount: EmailAccountType;
  // Needed on top of reading the record, where printing is a verb of its own
  // in the legacy permission list (`job-forms.print`).
  printPermission: Capability | null;
  emailPermission: Capability;
};

/**
 * The objects with a printed form — the legacy `print` and `send-email` verbs
 * of the same modules — and who may do either.
 *
 * Shared so the client offers Print and E-mail on exactly the objects the
 * server can render, to exactly the people it will render them for.
 */
export const PRINTABLE_OBJECTS = {
  quotations: {
    emailAccount: 'quotation',
    printPermission: null,
    emailPermission: 'sales.sendEmail',
  },
  invoices: {
    emailAccount: 'invoice',
    printPermission: null,
    emailPermission: 'sales.sendEmail',
  },
  'credit-notes': {
    emailAccount: 'invoice',
    printPermission: null,
    emailPermission: 'sales.sendEmail',
  },
  'job-forms': {
    emailAccount: 'jobForm',
    printPermission: 'jobForm.print',
    emailPermission: 'jobForm.sendEmail',
  },
} as const satisfies Record<string, Printable>;

export type PrintableObjectName = keyof typeof PRINTABLE_OBJECTS;

export const isPrintableObject = (
  objectName: string,
): objectName is PrintableObjectName => objectName in PRINTABLE_OBJECTS;

/** Where a printed record lives: `GET /print/{objectName}/{recordId}`. */
export const printPath = (objectName: string, recordId: string): string =>
  `/print/${objectName}/${recordId}`;

export const emailDocumentSchema = z.object({
  objectName: z.string(),
  recordId: z.uuid(),
  // Empty means the customer's own address.
  to: z.email().nullable(),
});

export type EmailDocument = z.infer<typeof emailDocumentSchema>;

export const emailDocumentResultSchema = z.object({
  to: z.string(),
  recordNumber: z.string(),
});

export type EmailDocumentResult = z.infer<typeof emailDocumentResultSchema>;
