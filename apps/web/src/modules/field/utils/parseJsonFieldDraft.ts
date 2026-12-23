export const parseJsonFieldDraft = (
  draft: string,
): { isValid: true; value: unknown } | { isValid: false } => {
  if (draft.trim() === '') return { isValid: true, value: null };

  try {
    const value: unknown = JSON.parse(draft);
    return { isValid: true, value };
  } catch {
    return { isValid: false };
  }
};
