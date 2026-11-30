import { describe, expect, it } from 'vitest';
import { recordLabel } from './recordLabel';

const object = { labelIdentifierFieldName: 'name' };

describe('recordLabel', () => {
  it('reads the object’s label identifier', () => {
    expect(recordLabel(object, { id: '1', name: 'Digicel' }, '1')).toBe(
      'Digicel',
    );
  });

  it('falls back when the field is absent, null or blank', () => {
    expect(recordLabel(object, { id: '1' }, 'fallback')).toBe('fallback');
    expect(recordLabel(object, { id: '1', name: null }, 'fallback')).toBe(
      'fallback',
    );
    expect(recordLabel(object, { id: '1', name: '' }, 'fallback')).toBe(
      'fallback',
    );
  });

  it('falls back when the record has not loaded', () => {
    expect(recordLabel(object, undefined, '…')).toBe('…');
  });

  it('stringifies a non-string identifier', () => {
    expect(recordLabel(object, { id: '1', name: 42 }, 'fallback')).toBe('42');
  });
});
