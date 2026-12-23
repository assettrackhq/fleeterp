import { describe, expect, it } from 'vitest';
import { requiresTwoFactor } from './twoFactorPolicy';

describe('requiresTwoFactor', () => {
  it('requires privileged administrators without 2FA to set it up', () => {
    expect(requiresTwoFactor(new Set(['workspace.manageRoles']), false)).toBe(
      true,
    );
    expect(
      requiresTwoFactor(new Set(['workspace.manageCredentials']), false),
    ).toBe(true);
  });

  it('allows members without privileged permissions and enrolled administrators', () => {
    expect(requiresTwoFactor(new Set(['customers:read']), false)).toBe(false);
    expect(requiresTwoFactor(new Set(['workspace.manageRoles']), true)).toBe(
      false,
    );
  });
});
