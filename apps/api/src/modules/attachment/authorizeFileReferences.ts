import { ORPCError } from '@orpc/server';
import { and, eq, inArray } from 'drizzle-orm';

import { db } from '#/db/client';
import { attachment } from '#/db/schema/attachment';
import type { ObjectDefinition } from '#/metadata/metadataService';
import type { ActorContext } from '#/metadata/recordRules';
import type { AnyRow } from '#/metadata/row';
import { attachmentReferences } from './attachmentReferences';
import { canReadAttachment } from './attachmentService';

/** A file already on the locked row needs no new claim from its writer. */
export const authorizeFileReferences = async (
  context: ActorContext,
  object: ObjectDefinition,
  values: AnyRow,
  current?: AnyRow,
): Promise<void> => {
  const retained = attachmentReferences(object, current ?? {});
  const claimedIds = [...attachmentReferences(object, values)].filter(
    (id) => !retained.has(id),
  );
  if (claimedIds.length === 0) return;

  const rows = await db
    .select({ id: attachment.id, uploadedBy: attachment.uploadedBy })
    .from(attachment)
    .where(
      and(
        eq(attachment.workspaceId, context.workspaceId),
        inArray(attachment.id, claimedIds),
      ),
    );
  const uploadedBy = new Map(rows.map((row) => [row.id, row.uploadedBy]));

  for (const id of claimedIds) {
    if (
      uploadedBy.get(id) === context.userId ||
      (uploadedBy.has(id) && (await canReadAttachment(context, id)))
    ) {
      continue;
    }
    // Do not reveal whether an id exists in another workspace or on a record
    // outside the caller's scope; either way, it is not this caller's upload.
    throw new ORPCError('FORBIDDEN', {
      message: 'You may not attach this file to the record',
    });
  }
};
