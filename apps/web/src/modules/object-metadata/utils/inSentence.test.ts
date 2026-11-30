import { describe, expect, it } from 'vitest';
import { inSentence } from './inSentence';

describe('inSentence', () => {
  it('lowercases an ordinary label', () => {
    expect(inSentence('Job forms')).toBe('job forms');
  });

  it('keeps an acronym in capitals', () => {
    expect(inSentence('SIM cards received')).toBe('SIM cards received');
    expect(inSentence('Asset IMEI')).toBe('asset IMEI');
  });

  it('lowercases a single capital letter', () => {
    expect(inSentence('A')).toBe('a');
  });
});
