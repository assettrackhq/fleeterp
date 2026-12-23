import { readFileSync } from 'node:fs';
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

  it('uses the system UI font with an optional serif for headings', () => {
    expect(theme).toMatch(/--font-sans:\s*ui-sans-serif, system-ui/);
    expect(theme).toContain(
      "--font-serif: 'Lora', ui-serif, Georgia, 'Times New Roman', Times, serif",
    );
    expect(index).not.toContain('@font-face');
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
