import { z } from 'zod';

/**
 * The SIM batch actions.
 *
 * Posting is a procedure rather than a status write: it creates stock, or it
 * turns SIMs on. The input is therefore the batch, never the status it should
 * end up in — a client that could name the outcome could reach it without the
 * work.
 */
export const simBatchActionSchema = z.object({ batchId: z.uuid() });

export const simBatchCancelSchema = z.object({
  // Which of the three documents, by its API name.
  objectName: z.enum([
    'sim-card-receives',
    'sim-card-activations',
    'sim-card-deactivations',
  ]),
  batchId: z.uuid(),
});

/** Only the two carrier requests can be mailed; a purchase is not sent out. */
export const simBatchRequestSchema = z.object({
  objectName: z.enum(['sim-card-activations', 'sim-card-deactivations']),
  batchId: z.uuid(),
});

export const simBatchResultSchema = z.object({
  status: z.string(),
  // How many SIM rows the action created or moved — the number the client
  // reports back, so "posted" is never a silent no-op.
  simCards: z.number().int(),
});

export const simBatchSendResultSchema = z.object({
  status: z.string(),
  simCards: z.number().int(),
  // Echoed back so the toast can say who it went to, which is the one thing a
  // user checks after pressing send.
  to: z.string(),
});

export type SimBatchResult = z.infer<typeof simBatchResultSchema>;
