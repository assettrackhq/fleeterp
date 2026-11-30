/**
 * Better Auth keeps a member's roles as one comma-separated string. These two
 * are the only places that know it.
 */
export const parseRoleKeys = (value: string | null | undefined): string[] =>
  (value ?? '')
    .split(',')
    .map((key) => key.trim())
    .filter((key) => key !== '');

export const formatRoleKeys = (keys: readonly string[]): string =>
  [...new Set(keys)].join(',');

/**
 * A new role's key, from its label and fixed from then on: members hold roles
 * by key, so a rename must not reach it. "Field Lead" → `fieldLead`, then
 * `fieldLead2` if that is taken.
 */
export const roleKeyFor = (
  label: string,
  taken: ReadonlySet<string>,
): string => {
  const [first = 'role', ...rest] = label
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((word) => word !== '');
  const base = [
    first,
    ...rest.map((word) => `${word[0]?.toUpperCase() ?? ''}${word.slice(1)}`),
  ].join('');

  let key = base;
  for (let suffix = 2; taken.has(key); suffix += 1) key = `${base}${suffix}`;

  return key;
};
