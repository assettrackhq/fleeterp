import { z } from 'zod';

/**
 * The history of one record.
 *
 * Read-only by design: there is no schema here for writing an entry, because
 * nothing outside the mutation service may write one. An audit trail a client
 * can post to is not an audit trail.
 */
export const activityQuerySchema = z.object({
  objectName: z.string(),
  recordId: z.uuid(),
  // Keyset on the timestamp, like every other list in the system.
  cursor: z.string().optional(),
  limit: z.number().int().min(1).max(100).default(25),
});

export const activityChangeSchema = z.object({
  from: z.unknown(),
  to: z.unknown(),
});

export const activityEntrySchema = z.object({
  id: z.uuid(),
  action: z.enum(['created', 'updated', 'deleted']),
  // Keyed by field name, so the client can label each line from metadata
  // instead of the server sending display text.
  changes: z.record(z.string(), activityChangeSchema),
  at: z.iso.datetime({ offset: true }),
  actorId: z.string().nullable(),
  // Resolved server-side: a panel would otherwise fetch one user per row.
  actorName: z.string().nullable(),
});

export const activityPageSchema = z.object({
  entries: z.array(activityEntrySchema),
  nextCursor: z.string().nullable(),
});

export type ActivityQuery = z.infer<typeof activityQuerySchema>;
export type ActivityEntry = z.infer<typeof activityEntrySchema>;
export type ActivityPage = z.infer<typeof activityPageSchema>;
