import type { ObjectDefinition } from './metadataService';
import type { AnyRow } from './row';
import { toWireValue } from './wireRow';

const isSame = (left: unknown, right: unknown): boolean => {
  if (left instanceof Date && right instanceof Date) {
    return left.getTime() === right.getTime();
  }

  if (left === null || right === null) return left === right;

  if (typeof left === 'object' || typeof right === 'object') {
    return JSON.stringify(left) === JSON.stringify(right);
  }

  return left === right;
};

/**
 * What actually changed, in the shape the client renders values in.
 *
 * Only the fields whose value moved: a form that posts forty fields and edits
 * one should leave one line in the history, not forty. Values go through the
 * same wire conversion a read does, so a date in the log and a date on the
 * screen are the same string.
 */
export const diffOf = (
  object: ObjectDefinition,
  before: AnyRow,
  after: AnyRow,
): Record<string, { from: unknown; to: unknown }> => {
  const changes: Record<string, { from: unknown; to: unknown }> = {};

  for (const field of object.fields) {
    if (field.isSystem) continue;

    const from = before[field.name];
    const to = after[field.name];

    if (!(field.name in after) || isSame(from, to)) continue;

    changes[field.name] = {
      from: toWireValue(field, from ?? null),
      to: toWireValue(field, to ?? null),
    };
  }

  return changes;
};
