export const isDefined = <T>(value: T | null | undefined): value is T =>
  value !== null && value !== undefined;

export const isNonEmptyString = (value: unknown): value is string =>
  typeof value === 'string' && value.trim().length > 0;

export const isNonEmptyArray = <T>(value: readonly T[]): value is [T, ...T[]] =>
  value.length > 0;

// Makes a non-exhaustive switch a compile error: adding a FieldType breaks the
// build in every place that must handle it.
export const assertNever = (value: never): never => {
  throw new Error(`Unhandled case: ${JSON.stringify(value)}`);
};
