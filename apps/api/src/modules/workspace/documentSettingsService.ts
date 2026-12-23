import type {
  DocumentSettings,
  DocumentSettingsUpdate,
} from '@fleeterp/contracts';
import { eq } from 'drizzle-orm';

import { db } from '#/db/client';
import { workspaceProfile } from '#/db/schema/workspaceProfile';

/**
 * The part of the workspace's settings row a printed document reads. Stored
 * on the profile row — one row of settings per workspace — but read and saved
 * on its own, so the settings screen can save it without the company form.
 *
 * The validity is the legacy quotation's "Validity 14 days" until someone
 * changes it.
 */
const DEFAULT_VALIDITY_DAYS = 14;

export const getDocumentSettings = async (
  workspaceId: string,
): Promise<DocumentSettings> => {
  const [row] = await db
    .select({
      bankAccountName: workspaceProfile.bankAccountName,
      bankAccountNumber: workspaceProfile.bankAccountNumber,
      bankName: workspaceProfile.bankName,
      bankBranch: workspaceProfile.bankBranch,
      bankBsb: workspaceProfile.bankBsb,
      bankIban: workspaceProfile.bankIban,
      bankSwift: workspaceProfile.bankSwift,
      documentTerms: workspaceProfile.documentTerms,
      quotationValidityDays: workspaceProfile.quotationValidityDays,
    })
    .from(workspaceProfile)
    .where(eq(workspaceProfile.workspaceId, workspaceId))
    .limit(1);

  return (
    row ?? {
      bankAccountName: null,
      bankAccountNumber: null,
      bankName: null,
      bankBranch: null,
      bankBsb: null,
      bankIban: null,
      bankSwift: null,
      documentTerms: null,
      quotationValidityDays: DEFAULT_VALIDITY_DAYS,
    }
  );
};

export const updateDocumentSettings = async (
  workspaceId: string,
  userId: string,
  input: DocumentSettingsUpdate,
): Promise<DocumentSettings> => {
  await db
    .insert(workspaceProfile)
    .values({
      ...input,
      // Saved before the company form: the billing fields stay unset until
      // the company chooses them, and printing refuses until then.
      workspaceId,
      currencyCode: '',
      locale: '',
      timeZone: '',
      taxName: '',
      createdBy: userId,
      updatedBy: userId,
    })
    .onConflictDoUpdate({
      target: workspaceProfile.workspaceId,
      set: { ...input, updatedBy: userId },
    });

  return getDocumentSettings(workspaceId);
};
