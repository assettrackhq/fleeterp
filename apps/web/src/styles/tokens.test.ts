import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const readSource = (path: string) =>
  readFileSync(new URL(path, import.meta.url), 'utf8');

const theme = readSource('./theme.css');
const index = readSource('./index.css');

describe('Routly design tokens', () => {
  it('keeps its neutral surfaces and base radius in both modes', () => {
    for (const token of [
      '--foreground: oklch(0.176 0 0)',
      '--card: oklch(1 0 0)',
      '--muted-foreground: oklch(0.53 0 0)',
      '--border: oklch(0.922 0 0)',
      '--radius: 0.5rem',
    ]) {
      expect(theme).toContain(token);
    }

    const dark = theme.split('.dark {')[1]?.split('}')[0];
    expect(dark).toContain('--background: oklch(0.129 0 0)');
    expect(dark).toContain('--card: oklch(0.186 0 0)');
    expect(dark).toContain('--muted-foreground: oklch(0.716 0 0)');
  });

  it('registers fluid type and spacing tokens as Tailwind utilities', () => {
    const registered = theme.split('@theme {')[1]?.split('}')[0];
    expect(registered).toContain('--text-title:');
    expect(registered).toContain('--text-field:');
    expect(registered).toContain('--spacing-control:');
    expect(registered).toContain('--spacing-menu:');
  });

  it('uses only registered type tokens on My jobs', () => {
    const registered = new Set(
      Array.from(
        theme.matchAll(/--text-([a-z][a-z0-9-]*):/g),
        ([, name]) => `text-${name}`,
      ),
    );
    const page = readSource('../modules/my-jobs/MyJobsPage.tsx');
    // These are colour utilities, not members of the type scale.
    const colours = new Set(['text-accent', 'text-muted-foreground']);
    const types = [...new Set(page.match(/\btext-[a-z-]+\b/g) ?? [])].filter(
      (utility) => !colours.has(utility),
    );

    expect(types.length).toBeGreaterThan(0);
    for (const type of types) {
      expect(
        registered.has(type),
        `${type} is not a registered type token`,
      ).toBe(true);
    }
  });

  it('keeps the primary action distinct from the brand accent', () => {
    expect(index).toContain('--color-accent: hsl(var(--accent))');
    expect(index).toContain(
      '--color-accent-foreground: hsl(var(--accent-foreground))',
    );
    expect(theme).toContain('--primary: var(--foreground)');
    expect(theme).not.toContain('--primary-accent:');
    expect(theme).toContain('--ring: hsl(var(--accent))');
    expect(theme).toContain('--sidebar-accent: var(--muted)');
    const button = readSource('../ui/input/button.tsx');
    expect(button).toContain('default: `bg-primary text-primary-foreground');
    expect(button).toContain('hover:opacity-90');
    const toaster = readSource('../ui/feedback/toaster.tsx');
    expect(toaster).toContain(
      "actionButton: 'bg-primary text-primary-foreground'",
    );
  });

  it('uses bundled fonts with system fallbacks and local font files', () => {
    expect(theme).toMatch(/--font-sans:\s*Inter, ui-sans-serif, system-ui/);
    expect(theme).toMatch(
      /--font-mono:\s*'JetBrains Mono', ui-monospace, SFMono-Regular/,
    );
    expect(theme).toContain(
      "--font-serif: 'Lora', ui-serif, Georgia, 'Times New Roman', Times, serif",
    );

    const fontFaces = index.match(/@font-face\s*\{[^}]+\}/g) ?? [];
    expect(fontFaces).toHaveLength(3);
    for (const fontFace of fontFaces) {
      expect(fontFace).toContain('font-display: swap;');
      const source = fontFace.match(
        /src:\s*url\('(\/fonts\/[^']+\.woff2)'\) format\('woff2'\);/,
      )?.[1];
      expect(source, fontFace).toBeDefined();
      if (source !== undefined) {
        expect(
          existsSync(new URL(`../../public${source}`, import.meta.url)),
        ).toBe(true);
      }
    }
    expect(index).toMatch(
      /font-family: 'Inter';\s+font-style: normal;\s+font-weight: 400;/,
    );
    expect(index).toMatch(
      /font-family: 'Inter';\s+font-style: normal;\s+font-weight: 600;/,
    );
    expect(index).toMatch(
      /font-family: 'JetBrains Mono';\s+font-style: normal;\s+font-weight: 400;/,
    );
  });

  it('ships the font licences', () => {
    for (const licence of ['OFL-Inter.txt', 'OFL-JetBrainsMono.txt']) {
      expect(readSource(`../../public/fonts/${licence}`)).toContain(
        'SIL OPEN FONT LICENSE',
      );
    }
  });

  it('does not reference external font hosts anywhere in the web app', () => {
    const webRoot = fileURLToPath(new URL('../../', import.meta.url));
    const excludedDirectories = new Set([
      'node_modules',
      'dist',
      'playwright-report',
      'test-results',
    ]);
    const collectFiles = (directory: string): string[] =>
      readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
        const path = join(directory, entry.name);
        if (entry.isDirectory()) {
          return excludedDirectories.has(entry.name) ? [] : collectFiles(path);
        }
        return entry.isFile() ? [path] : [];
      });
    const files = collectFiles(webRoot);
    const externalHosts = [
      'fonts.google' + 'apis.com',
      'fonts.g' + 'static.com',
    ];

    for (const path of files) {
      const contents = readFileSync(path, 'utf8');
      for (const host of externalHosts) {
        expect(contents, `${path} references ${host}`).not.toContain(host);
      }
    }
  });

  it.each([
    ['micro', '0.625rem'],
    ['tick', 'max(0.625rem, min(0.688rem, 0.631rem + 0.458vi))'],
    ['caption', 'max(0.688rem, min(0.75rem, 0.66rem + 0.229vi))'],
    ['label', 'max(0.75rem, min(0.813rem, 0.735rem + 0.311vi))'],
    ['body', 'max(0.75rem, min(0.875rem, 0.706rem + 0.681vi))'],
    ['field', 'max(0.813rem, min(0.875rem, 0.806rem + 0.229vi))'],
    ['title', 'max(1.125rem, min(1.375rem, 1.057rem + 1.374vi))'],
    ['heading', 'max(1.5rem, min(2.25rem, 1.29rem + 4.169vi))'],
    ['figure', 'max(0.875rem, min(1.25rem, 0.809rem + 1.328vi))'],
    ['stat', 'max(1.25rem, min(1.875rem, 1.102rem + 2.969vi))'],
    ['hero', 'max(1.375rem, min(2.25rem, 1.154rem + 4.444vi))'],
  ])('defines the Routly %s type token', (name, value) => {
    expect(theme).toContain(`--text-${name}: ${value};`);
  });

  it('shares the table and control metrics with Tailwind', () => {
    expect(index).toContain('--record-table-row-height: var(--spacing-row)');
    expect(index).toContain(
      '--record-table-header-height: var(--spacing-head)',
    );
    expect(theme).toContain('--spacing-control:');
    expect(theme).toContain('--spacing-menu:');

    // The virtualiser estimates the 16px row padding plus 20px content height.
    const table = readSource('../modules/record/record-table/RecordTable.tsx');
    expect(table).toContain('const ESTIMATED_ROW_HEIGHT = 36;');
  });
});
