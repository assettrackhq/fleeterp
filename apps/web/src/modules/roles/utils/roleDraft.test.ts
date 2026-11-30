import { describe, expect, it } from 'vitest';
import {
  effectiveActions,
  type RoleDraft,
  toggleDefaultAction,
  toggleObjectAction,
} from './roleDraft';

const draft = (overrides: Partial<RoleDraft> = {}): RoleDraft => ({
  label: 'Auditor',
  description: null,
  permissions: [],
  recordActions: ['read'],
  overrides: {},
  ...overrides,
});

describe('the role draft', () => {
  it('turns a change to one object into an override of that object only', () => {
    const next = toggleObjectAction(draft(), 'invoices', 'update', true);

    expect(next.overrides).toEqual({ invoices: ['read', 'update'] });
    expect(effectiveActions(next, 'assets')).toEqual(['read']);
  });

  it('drops an override once it matches the default again', () => {
    const edited = toggleObjectAction(draft(), 'invoices', 'update', true);

    expect(
      toggleObjectAction(edited, 'invoices', 'update', false).overrides,
    ).toEqual({});
  });

  it('keeps an object the role may not see out entirely', () => {
    const hidden = toggleObjectAction(
      draft({ recordActions: ['read', 'update'] }),
      'invoices',
      'read',
      false,
    );

    expect(hidden.overrides).toEqual({ invoices: [] });
  });

  it('ticks See along with anything that needs it', () => {
    expect(
      toggleDefaultAction(draft({ recordActions: [] }), 'delete', true)
        .recordActions,
    ).toEqual(['read', 'delete']);
  });
});
