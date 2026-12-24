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
      // The demo company is the PNG legacy tenant: kina, en-PG clock, 10% GST
      // added to its prices.
      currencyCode: 'PGK',
      locale: 'en-PG',
      timeZone: 'Pacific/Port_Moresby',
      taxName: 'GST',
      taxRateBps: 1000,
      isTaxInclusive: false,
      bankAccountName: 'Acme Tracking Ltd',
      bankAccountNumber: '1000000000',
      bankName: 'Demo Bank PNG',
      bankBranch: 'Port Moresby',
      bankBsb: '088-950',
      bankIban: null,
      bankSwift: null,
      documentTerms: [
        'Installation outside Port Moresby is charged for travel and accommodation.',
        'A 50% deposit is due before hardware is ordered or installed.',
        'Hardware carries a 12-month warranty from the date of installation.',
        'Prices are in kina and exclude GST at 10%.',
      ].join('\n'),
    })
    .onConflictDoNothing({ target: workspaceProfile.workspaceId });
};
