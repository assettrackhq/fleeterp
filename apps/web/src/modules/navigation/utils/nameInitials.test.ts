import { describe, expect, it } from 'vitest';

import { nameInitials } from './nameInitials';

describe('nameInitials', () => {
  it('takes the first letter of the first two words', () => {
    expect(nameInitials('Acme Tracking Ltd')).toBe('AT');
    expect(nameInitials('Coral Sea Logistics Pty Ltd')).toBe('CS');
  });

  it('handles a single word', () => {
    expect(nameInitials('Digicel')).toBe('D');
  });

  it('is empty for an empty name, so the caller can draw an icon instead', () => {
    expect(nameInitials('')).toBe('');
    expect(nameInitials('   ')).toBe('');
  });
});
