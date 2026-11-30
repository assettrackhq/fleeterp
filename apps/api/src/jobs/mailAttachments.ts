import { Buffer } from 'node:buffer';

import type { OutboundMessage } from '#/lib/mailer';
import { exportRecords } from '#/modules/export/exportService';
import { renderDocument } from '#/modules/print/printService';
import type { MailJob } from './queues';

type Attachment = NonNullable<OutboundMessage['attachments']>[number];

const fromFile = async (file: File): Promise<Attachment> => ({
  filename: file.name,
  content: Buffer.from(await file.arrayBuffer()),
  contentType: file.type,
});

/**
 * The files a queued message carries, built as it is sent — so they show the
 * record as it stands then. No permission check here: whoever queued the mail
 * was allowed to send it, and that was checked when they did.
 */
export const renderMailAttachments = async (
  data: MailJob,
): Promise<OutboundMessage['attachments']> => {
  const { attachment } = data;

  if (attachment === undefined) return undefined;

  switch (attachment.kind) {
    case 'document': {
      const { filename, bytes } = await renderDocument(
        data.workspaceId,
        data.objectName,
        data.recordId,
      );

      return [{ filename, content: bytes, contentType: 'application/pdf' }];
    }
    case 'records':
      return [
        await fromFile(await exportRecords(data.workspaceId, attachment.query)),
      ];
  }
};
