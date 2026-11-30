import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { LUCIDE_ICONS } from './lucideIcon';

/**
 * The catalogue lives in the API and the icons live here, so nothing but this
 * test keeps them honest: seed an object with an icon this bundle does not
 * carry and the menu silently draws a table instead.
 *
 * It reads the sources as text rather than importing them — the API's modules
 * resolve through Node subpath imports and pull in a database client, neither
 * of which belongs in a web unit test.
 */
const directoriesNamingIcons = [
  '../../../../api/src/db/catalogue/',
  '../../../../api/src/modules/report/',
  '../../../../api/src/modules/sales/reports/',
];

const iconNamesIn = (relativeDirectory: string): string[] => {
  const directory = fileURLToPath(new URL(relativeDirectory, import.meta.url));

  return readdirSync(directory)
    .filter((entry) => entry.endsWith('.ts'))
    .flatMap((entry) => {
      const source = readFileSync(directory + entry, 'utf8');

      return [...source.matchAll(/icon: '([A-Za-z0-9]+)'/g)].map(
        ([, name]) => name ?? '',
      );
    });
};

describe('the icon registry', () => {
  const named = [
    ...new Set(directoriesNamingIcons.flatMap(iconNamesIn)),
  ].sort();

  it('finds every icon the server names', () => {
    expect(named.length).toBeGreaterThan(0);
    expect(named.filter((name) => !(name in LUCIDE_ICONS))).toEqual([]);
  });

  it('carries nothing the server never asks for, beyond the fallback', () => {
    const unused = Object.keys(LUCIDE_ICONS).filter(
      (name) => !named.includes(name) && name !== 'Table',
    );

    expect(unused).toEqual([]);
  });
});
