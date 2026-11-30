import { ALL_CAPABILITIES } from '@fleeterp/contracts';
import { describe, expect, it } from 'vitest';

import { effectivePermissions, type RoleGrant } from './effectivePermissions';

const OBJECTS = ['assets', 'invoices', 'job-forms'];

const role = (grant: Partial<RoleGrant>): RoleGrant => ({
  hasFullAccess: false,
  permissions: [],
  recordActions: [],
  overrides: new Map(),
  ...grant,
});

describe('effectivePermissions', () => {
  it('lets an override replace the default for its object, both ways', () => {
    const granted = effectivePermissions(
      [
        role({
          recordActions: ['read', 'update'],
          overrides: new Map([
            ['invoices', ['read']],
            ['job-forms', ['read', 'create', 'update']],
          ]),
        }),
      ],
      OBJECTS,
    );

    expect(granted.has('assets:update')).toBe(true);
    expect(granted.has('invoices:read')).toBe(true);
    expect(granted.has('invoices:update')).toBe(false);
    expect(granted.has('job-forms:create')).toBe(true);
  });

  it('adds roles up rather than letting one narrow another', () => {
    const granted = effectivePermissions(
      [
        role({
          overrides: new Map([['invoices', []]]),
          recordActions: ['read'],
        }),
        role({ recordActions: ['read'], permissions: ['sales.post'] }),
      ],
      OBJECTS,
    );

    expect(granted.has('invoices:read')).toBe(true);
    expect(granted.has('sales.post')).toBe(true);
  });

  it('gives full access every object and every capability', () => {
    const granted = effectivePermissions(
      [role({ hasFullAccess: true })],
      OBJECTS,
    );

    expect(granted.has('job-forms:delete')).toBe(true);
    expect(
      ALL_CAPABILITIES.every((capability) => granted.has(capability)),
    ).toBe(true);
  });

  it('leaves a member without roles the catalogue and their own feed only', () => {
    expect([...effectivePermissions([], OBJECTS)]).toEqual([
      'metadata.read',
      'notification.read',
    ]);
  });
});
