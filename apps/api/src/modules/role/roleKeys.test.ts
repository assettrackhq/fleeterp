import { describe, expect, it } from 'vitest';

import { roleKeyFor } from './roleKeys';

describe('roleKeyFor', () => {
  it('makes a key from the label, and a new one when it is taken', () => {
    expect(roleKeyFor('Field Lead — Lae', new Set())).toBe('fieldLeadLae');
    expect(roleKeyFor('Field lead', new Set(['fieldLead']))).toBe('fieldLead2');
  });
});
