import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { nextTheme, THEME_IDS, THEMES, type Theme } from './themes';

const css = readFileSync(
  new URL('../../styles/theme.css', import.meta.url),
  'utf8',
);

/** Where each mode's tokens live: light is the base, the other two override it. */
const SELECTOR: Record<string, string> = {
  light: ':root',
  soft: "[data-theme='soft']",
  dark: '.dark',
};

describe('THEMES', () => {
  it('has a block in the stylesheet for every mode it offers', () => {
    for (const { id } of THEMES) {
      expect(css).toContain(`${SELECTOR[id]} {`);
    }
  });

  it('gives soft its own surfaces and nothing else', () => {
    const body = css.split("[data-theme='soft'] {")[1]?.split('}')[0] ?? '';

    // The point of the mode: the page is the grey one and the panels are white.
    expect(body).toContain('--background:');
    expect(body).toContain('--card: oklch(1 0 0)');
    expect(body).toContain('--sidebar: oklch(1 0 0)');

    // Foregrounds and brand tokens stay the light theme's, which is what keeps
    // the contrast ratios those were picked for.
    expect(body).not.toContain('--foreground:');
    expect(body).not.toContain('--primary:');
  });

  it('cycles through every mode and comes back', () => {
    const visited = THEME_IDS.reduce<Theme[]>(
      (seen) => [...seen, nextTheme(seen.at(-1) ?? 'light')],
      ['light'],
    );

    expect(visited).toEqual(['light', 'soft', 'dark', 'light']);
  });
});
