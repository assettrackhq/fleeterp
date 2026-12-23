import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ACCENTS } from './accents';

const css = readFileSync(
  new URL('../../styles/theme.css', import.meta.url),
  'utf8',
).replaceAll(/\s+/g, ' ');
const ids = [...css.matchAll(/(?:\.dark)?\[data-accent='([a-z]+)'\]/g)].map(
  ([, id]) => id,
);

describe('ACCENTS', () => {
  it('offers exactly the accents the stylesheet defines', () => {
    expect([...new Set(ids)].sort()).toEqual(
      ACCENTS.map(({ id }) => id).sort(),
    );
  });

  it('provides a light and dark value for every accent', () => {
    for (const { id } of ACCENTS) {
      expect(css).toContain(`[data-accent='${id}'] { --accent:`);
      expect(css).toContain(`.dark[data-accent='${id}'] { --accent:`);
    }
  });
});
