import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ACCENTS } from './accents';

const css = readFileSync(
  new URL('../../styles/theme.css', import.meta.url),
  'utf8',
);

const rules = [...css.matchAll(/\[data-accent='([a-z]+)'\] \{([^}]*)\}/g)];

describe('ACCENTS', () => {
  it('offers exactly the accents the stylesheet defines', () => {
    expect(rules.map(([, id]) => id).sort()).toEqual(
      ACCENTS.map(({ id }) => id).sort(),
    );
  });

  it('gives each one both variables the brand tokens read', () => {
    for (const [, id, body] of rules) {
      expect(`${id}: ${body}`).toContain('--brand-hue:');
      expect(`${id}: ${body}`).toContain('--brand-chroma:');
    }
  });
});
