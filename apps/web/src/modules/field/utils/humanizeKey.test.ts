import { describe, expect, it } from 'vitest';
import { humanizeKey } from './humanizeKey';

describe('humanizeKey', () => {
  it('splits camelCase and snake_case into a sentence-case label', () => {
    expect(humanizeKey('airCon')).toBe('Air con');
    expect(humanizeKey('brake_light')).toBe('Brake light');
    expect(humanizeKey('horn')).toBe('Horn');
  });
});
