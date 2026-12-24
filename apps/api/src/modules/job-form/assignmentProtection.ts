import { z } from 'zod';
import { isAssignedOnly } from '#/metadata/readScope';
import type { ActorContext } from '#/metadata/recordRules';

const detailsSchema = z
  .object({ assigneeIds: z.array(z.string().uuid()).max(20).optional() })
  .passthrough();

export const storedAssigneeIds = (value: unknown): string[] => {
  const parsed = detailsSchema.safeParse(value);
  return parsed.success ? (parsed.data.assigneeIds ?? []) : [];
};

/** The assignment procedure alone owns this key inside checklist JSON. */
export const preserveAssignmentIds = (
  current: unknown,
  submitted: unknown,
  actor?: ActorContext,
): unknown => {
  const parsed = z.object({}).passthrough().safeParse(submitted);
  const currentDetails = z.object({}).passthrough().safeParse(current);
  const revisions =
    isAssignedOnly(actor) && currentDetails.success ? currentDetails.data : {};
  const details = {
    ...revisions,
    ...(parsed.success ? parsed.data : {}),
  };
  const assigneeIds = storedAssigneeIds(current);
  if (assigneeIds.length > 0) return { ...details, assigneeIds };
  const { assigneeIds: _discarded, ...unprotected } = details;
  return unprotected;
};
