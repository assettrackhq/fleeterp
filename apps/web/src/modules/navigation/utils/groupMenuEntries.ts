import type { ObjectMetadata } from '@fleeterp/contracts';

/**
 * The menu is a flat list of objects with an optional parent label, and this
 * turns it into the two-level tree the sidebar draws.
 *
 * A group takes the position of its first member, so the order the catalogue
 * declares is the order the menu shows — grouping never reshuffles the list.
 */
export type MenuEntry =
  | { kind: 'object'; object: ObjectMetadata }
  | { kind: 'group'; label: string; objects: ObjectMetadata[] };

export const groupMenuEntries = (objects: ObjectMetadata[]): MenuEntry[] => {
  const entries: MenuEntry[] = [];
  const groupIndexByLabel = new Map<string, number>();

  for (const object of objects) {
    const label = object.menuParent;

    if (label === null || label === '') {
      entries.push({ kind: 'object', object });
      continue;
    }

    const index = groupIndexByLabel.get(label);
    const existing = index === undefined ? undefined : entries[index];

    if (existing?.kind === 'group') {
      existing.objects.push(object);
      continue;
    }

    groupIndexByLabel.set(label, entries.length);
    entries.push({ kind: 'group', label, objects: [object] });
  }

  // A group of one is a nested click for nothing.
  return entries.map((entry) =>
    entry.kind === 'group' && entry.objects.length === 1 && entry.objects[0]
      ? { kind: 'object', object: entry.objects[0] }
      : entry,
  );
};
