import type { ObjectMetadata } from '@fleeterp/contracts';
import { describe, expect, it } from 'vitest';

import { groupMenuEntries } from './groupMenuEntries';

const object = (
  namePlural: string,
  menuParent: string | null = null,
): ObjectMetadata => ({ namePlural, menuParent }) as unknown as ObjectMetadata;

describe('groupMenuEntries', () => {
  it('leaves ungrouped objects alone', () => {
    const entries = groupMenuEntries([object('assets'), object('customers')]);

    expect(entries.map((entry) => entry.kind)).toEqual(['object', 'object']);
  });

  it('collects objects that share a parent into one node', () => {
    const entries = groupMenuEntries([
      object('assets'),
      object('sim-cards', 'SIM cards'),
      object('sim-card-receives', 'SIM cards'),
    ]);

    expect(entries).toHaveLength(2);
    expect(entries[1]).toMatchObject({ kind: 'group', label: 'SIM cards' });
  });

  it('keeps a group where its first member was, not at the end', () => {
    const entries = groupMenuEntries([
      object('sim-cards', 'SIM cards'),
      object('assets'),
      object('sim-card-receives', 'SIM cards'),
    ]);

    expect(entries[0]).toMatchObject({ kind: 'group' });
    expect(entries[1]).toMatchObject({ kind: 'object' });
  });

  it('does not nest a group of one', () => {
    const entries = groupMenuEntries([object('sim-cards', 'SIM cards')]);

    expect(entries[0]).toEqual({
      kind: 'object',
      object: expect.objectContaining({ namePlural: 'sim-cards' }),
    });
  });
});
