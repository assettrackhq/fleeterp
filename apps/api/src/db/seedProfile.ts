import { db } from '#/db/client';
import { workspaceProfile } from '#/db/schema/workspaceProfile';

/**
 * The company block and the footer of a printed document, for a demo
 * workspace. The disclaimer's points are the ones the live invoice prints; the
 * address and the bank are invented.
 *
 * Written only when the workspace has no profile yet — once someone saves the
 * settings form, the seed never writes over it.
 */
export const seedProfile = async (workspaceId: string): Promise<void> => {
  await db
    .insert(workspaceProfile)
    .values({
      workspaceId,
      address: 'Section 21, Allotment 7, Waigani Drive',
      address2: 'Port Moresby, NCD',
      website: 'www.acme-tracking.example',
      contactNo: '+675 300 0000',
      gstNo: '500000000',
      csEmail: 'accounts@acme-tracking.example',
      bankAccountName: 'Acme Tracking Ltd',
      bankAccountNumber: '1000000000',
      bankName: 'Demo Bank PNG',
      bankBranch: 'Port Moresby',
      bankBsb: '088-950',
      documentTerms: [
        'Installation outside Port Moresby is charged for travel and accommodation.',
        'A 50% deposit is due before hardware is ordered or installed.',
        'Hardware carries a 12-month warranty from the date of installation.',
        'Prices are in kina and include GST at 10%.',
      ].join('\n'),
    })
    .onConflictDoNothing({ target: workspaceProfile.workspaceId });
};
