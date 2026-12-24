import { asRecord } from './valueGuards';

/** Only the named boolean changes; dispatch assignments and other JSON survive. */
export const updateJsonChecklist = (
  value: unknown,
  key: string,
  checked: boolean,
): Record<string, unknown> => {
  const details = asRecord(value) ?? {};
  const checklist = asRecord(details.checklist);
  if (checklist !== null) {
    return { ...details, checklist: { ...checklist, [key]: checked } };
  }
  if (Object.values(details).some((item) => typeof item === 'boolean')) {
    return { ...details, [key]: checked };
  }
  return { ...details, checklist: { [key]: checked } };
};
