import type { DocumentSettings, WorkspaceProfile } from '@fleeterp/contracts';
import type { Content } from 'pdfmake/interfaces';

import type { BillingParty } from '#/modules/customer/billingParty';
import { loadCompanyLogo } from '#/modules/workspace/companyLogo';
import { getDocumentSettings } from '#/modules/workspace/documentSettingsService';
import { getProfile } from '#/modules/workspace/profileService';

/**
 * Who a printed document is from: the company block every legacy print opens
 * with, and the settings the footer reads.
 */
export type Letterhead = {
  profile: WorkspaceProfile;
  settings: DocumentSettings;
  logo: string | null;
};

export const loadLetterhead = async (
  workspaceId: string,
  includeLogo = true,
): Promise<Letterhead> => {
  const [profile, settings] = await Promise.all([
    getProfile(workspaceId),
    getDocumentSettings(workspaceId),
  ]);

  const logo = includeLogo
    ? await loadCompanyLogo(workspaceId, profile.logoPath)
    : null;

  return { profile, settings, logo };
};

const present = (lines: (string | null | false)[]): string[] =>
  lines.filter(
    (line): line is string => typeof line === 'string' && line !== '',
  );

const companyBlock = ({ profile, logo }: Letterhead): Content => ({
  stack: [
    ...(logo === null
      ? []
      : [
          {
            image: logo,
            fit: [160, 64] as [number, number],
            margin: [0, 0, 0, 6] as [number, number, number, number],
          },
        ]),
    { text: profile.name, bold: true, fontSize: 12, margin: [0, 0, 0, 2] },
    ...present([
      profile.address,
      profile.address2,
      profile.website,
      profile.contactNo !== null && `Phone ${profile.contactNo}`,
      profile.csEmail,
      profile.gstNo !== null &&
        `${profile.taxName === '' ? 'Tax' : profile.taxName} Reg No: ${profile.gstNo}`,
    ]).map((text) => ({ text, color: '#444444' })),
  ],
});

/** Label–value rows without rules, for the header and the detail blocks. */
export const detailRows = (
  rows: [string, string][],
  widths: [number | string, number | string] = [70, '*'],
): Content => ({
  table: {
    widths,
    body: rows
      .filter(([, value]) => value !== '')
      .map(([label, value]) => [
        { text: label, color: '#666666' },
        { text: value, bold: label === 'No.' },
      ]),
  },
  layout: 'noBorders',
});

/**
 * The top of every printed document: the company on the left, the title in
 * the middle, the number and dates on the right, and — once the document has
 * left draft — its status stamped under them.
 */
export const documentHeader = (
  letterhead: Letterhead,
  {
    title,
    meta,
    stamp,
  }: { title: string; meta: [string, string][]; stamp: string | null },
): Content => ({
  columns: [
    { width: '*', stack: [companyBlock(letterhead)] },
    {
      width: 'auto',
      text: title,
      bold: true,
      fontSize: 16,
      margin: [12, 0, 12, 0],
    },
    {
      width: 190,
      stack: [
        detailRows(meta),
        ...(stamp === null
          ? []
          : [
              {
                text: stamp,
                bold: true,
                fontSize: 14,
                color: '#b42318',
                alignment: 'right' as const,
                margin: [0, 6, 0, 0] as [number, number, number, number],
              },
            ]),
      ],
    },
  ],
  margin: [0, 0, 0, 16],
});

/** The customer a document is addressed to, under a heading. */
export const partyBlock = (heading: string, party: BillingParty): Content => ({
  stack: [
    { text: heading, bold: true, color: '#666666', margin: [0, 0, 0, 2] },
    { text: party.name, bold: true },
    ...party.address,
    ...present([
      party.attention !== null && `Attn: ${party.attention}`,
      party.phone !== null && `Telp: ${party.phone}`,
      party.email !== null && `Email: ${party.email}`,
    ]),
  ],
});

/** A numbered list under a heading, or nothing when there is nothing in it. */
export const numberedBlock = (
  heading: string,
  text: string | null,
): Content[] => {
  const points = present((text ?? '').split('\n').map((line) => line.trim()));

  if (points.length === 0) return [];

  return [
    { text: heading, bold: true, margin: [0, 0, 0, 2] },
    { ol: points, fontSize: 8, margin: [0, 0, 0, 8] },
  ];
};

/** Where to pay, as the legacy invoice prints it. */
export const bankBlock = ({ settings }: Letterhead): Content[] => {
  const rows: [string, string][] = [
    ['Account name', settings.bankAccountName ?? ''],
    ['Account no.', settings.bankAccountNumber ?? ''],
    ['IBAN', settings.bankIban ?? ''],
    ['SWIFT/BIC', settings.bankSwift ?? ''],
    ['Bank', settings.bankName ?? ''],
    ['Branch', settings.bankBranch ?? ''],
    ['BSB', settings.bankBsb ?? ''],
  ];

  if (rows.every(([, value]) => value === '')) return [];

  return [
    { text: 'Bank detail', bold: true, margin: [0, 0, 0, 2] },
    detailRows(rows),
  ];
};

export const signatureLine = (label: string): Content => ({
  stack: [
    {
      canvas: [{ type: 'line', x1: 0, y1: 0, x2: 200, y2: 0, lineWidth: 0.5 }],
      margin: [0, 36, 0, 2],
    },
    { text: label, color: '#666666' },
  ],
});
