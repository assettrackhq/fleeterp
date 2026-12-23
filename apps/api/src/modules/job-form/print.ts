import type { Content } from 'pdfmake/interfaces';

import { db } from '#/db/client';
import { fieldText } from '#/metadata/fieldText';
import { getField } from '#/metadata/metadataService';
import { requireRecord } from '#/metadata/recordGuards';
import { resolveRelations } from '#/metadata/relationLabels';
import { loadBillingParty } from '#/modules/customer/billingParty';
import {
  documentHeader,
  loadLetterhead,
  partyBlock,
} from '#/modules/print/letterhead';
import { renderPdf } from '#/modules/print/pdf';
import type { PrintLayout } from '#/modules/print/printLayout';
import { recordSheet, signatureRow } from '#/modules/print/recordSheet';
import { type JobDevice, loadJobDevices } from './devices';

// The header and the customer block say these; the sheet does not repeat them.
const IN_HEADER = new Set([
  'recordNumber',
  'status',
  'jobDate',
  'taskTypeId',
  'technician',
  'customerId',
]);

const deviceTable = (devices: JobDevice[]): Content => ({
  stack: [
    {
      text: `Installed devices (${devices.length})`,
      bold: true,
      margin: [0, 8, 0, 4],
    },
    {
      table: {
        headerRows: 1,
        widths: [48, '*', '*', 80, 100],
        body: [
          ['Work', 'Device', 'Serial / IMEI', 'Position', 'SIM'].map(
            (text) => ({ text, bold: true }),
          ),
          ...devices.map((device) => [
            { install: 'Install', replace: 'Replace', remove: 'Remove' }[
              device.deviceAction
            ],
            device.deviceAction === 'replace'
              ? `${device.oldRecordNumber ?? ''} -> ${device.newRecordNumber ?? ''}`
              : (device.newRecordNumber ?? device.oldRecordNumber ?? ''),
            [
              device.serialNumber === null
                ? null
                : `Serial ${device.serialNumber}`,
              device.imei === null ? null : `IMEI ${device.imei}`,
            ]
              .filter((text) => text !== null)
              .join('\n'),
            device.vehiclePosition ?? '',
            device.simCardIccid ?? device.simRecordNumber ?? '',
          ]),
        ],
      },
      layout: 'lightHorizontalLines',
      fontSize: 8,
    },
  ],
  margin: [0, 0, 0, 12],
});

const loadJobForm = async (workspaceId: string, recordId: string) => {
  const { object, row } = await requireRecord(
    db,
    workspaceId,
    'job-forms',
    recordId,
  );
  const [[resolved], party, devices] = await Promise.all([
    resolveRelations(workspaceId, object, [row]),
    loadBillingParty(workspaceId, String(row.customerId)),
    loadJobDevices(db, workspaceId, recordId),
  ]);

  return { object, row: resolved ?? row, party, devices };
};

/**
 * The job form as the technician's customer copy: the work, the vehicle, the
 * checklist and both signatures. The legacy print of it was not reachable,
 * so the page is the record sheet every object could print,
 * under the same letterhead as the sales documents.
 */
export const jobFormPrintLayout: PrintLayout = {
  render: async (workspaceId, recordId) => {
    const [{ object, row, party, devices }, letterhead] = await Promise.all([
      loadJobForm(workspaceId, recordId),
      loadLetterhead(workspaceId),
    ]);
    const { profile } = letterhead;
    const show = (name: string) =>
      fieldText(getField(object, name), row[name], profile);
    const recordNumber = show('recordNumber');

    return {
      filename: `job-form-${recordNumber}.pdf`,
      bytes: await renderPdf({
        info: { title: `Job form ${recordNumber}` },
        content: [
          documentHeader(letterhead, {
            title: 'JOB FORM',
            meta: [
              ['No.', recordNumber],
              ['Date', show('jobDate')],
              ['Task', show('taskTypeId')],
              ['Technician', show('technician')],
            ],
            stamp: row.status === 'completed' ? 'COMPLETED' : null,
          }),
          { stack: [partyBlock('Customer', party)], margin: [0, 0, 0, 12] },
          ...recordSheet(object, row, profile, IN_HEADER),
          ...(devices.length === 0 ? [] : [deviceTable(devices)]),
          await signatureRow(workspaceId, object, row),
        ],
      }),
    };
  },

  envelope: async (workspaceId, recordId) => {
    const [{ row, party }, { profile }] = await Promise.all([
      loadJobForm(workspaceId, recordId),
      loadLetterhead(workspaceId, false),
    ]);
    const recordNumber = String(row.recordNumber);

    return {
      recordNumber,
      recipient: party.email,
      subject: `Job form ${recordNumber} from ${profile.name}`,
      body: [
        `Dear ${party.attention ?? party.name},`,
        '',
        `Please find attached job form ${recordNumber}, your copy of the work done.`,
        '',
        'Kind regards,',
        profile.name,
      ].join('\n'),
    };
  },
};
