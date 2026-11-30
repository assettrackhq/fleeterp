import { readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, normalize, relative, sep } from 'node:path';
import { describe, expect, it } from 'vitest';

const MODULES = new URL('.', import.meta.url).pathname.replace(/\/$/, '');

const IMPORT = /from '([^']+)'/g;

const sourceFiles = (dir: string): string[] =>
  readdirSync(dir).flatMap((entry) => {
    const path = join(dir, entry);

    if (statSync(path).isDirectory()) return sourceFiles(path);

    return /\.tsx?$/.test(entry) ? [path] : [];
  });

const moduleOf = (path: string): string =>
  relative(MODULES, path).split(sep)[0] ?? '';

/**
 * Which module a specifier lands in, or undefined when it leaves `modules/`
 * entirely — `@/ui`, `@/lib`, a package. Both spellings the codebase uses are
 * resolved: the `@/modules/…` alias and a relative path.
 */
const targetModule = (file: string, specifier: string): string | undefined => {
  if (specifier.startsWith('@/modules/')) return specifier.split('/')[2];

  if (!specifier.startsWith('.')) return undefined;

  const resolved = normalize(join(dirname(file), specifier));

  return resolved.startsWith(MODULES + sep) ? moduleOf(resolved) : undefined;
};

const graph = (): Map<string, Set<string>> => {
  const edges = new Map<string, Set<string>>();

  for (const file of sourceFiles(MODULES)) {
    const from = moduleOf(file);
    const contents = readFileSync(file, 'utf8');

    for (const [, specifier] of contents.matchAll(IMPORT)) {
      const to = targetModule(file, specifier ?? '');

      if (to === undefined || to === from) continue;

      edges.set(from, (edges.get(from) ?? new Set()).add(to));
    }
  }

  return edges;
};

/** Every cycle reachable in the graph, as the path that closes it. */
const cycles = (edges: Map<string, Set<string>>): string[] => {
  const found: string[] = [];
  const seen = new Set<string>();

  const walk = (node: string, path: string[]): void => {
    const start = path.indexOf(node);

    if (start !== -1) {
      found.push([...path.slice(start), node].join(' → '));
      return;
    }

    if (seen.has(node)) return;

    seen.add(node);

    for (const next of edges.get(node) ?? []) walk(next, [...path, node]);
  };

  for (const node of edges.keys()) walk(node, []);

  return found;
};

describe('the module graph', () => {
  /**
   * Modules split into two kinds, and the split only holds while the arrows
   * run one way. Foundations — `field`, `record-picker`, `record-mutations`,
   * `object-metadata`, `permissions`, `theme` — know nothing about the screens
   * that use them; features may use anything below them.
   *
   * Three cycles had formed before this test existed, all from the same cause:
   * the field kit lived inside `record/`, so a panel that wanted to render one
   * value had to import the whole feature, and `record` imported the panel
   * back. Acyclicity is the part of the rule a machine can check.
   */
  it('has no cycles', () => {
    expect(cycles(graph())).toEqual([]);
  });
});
