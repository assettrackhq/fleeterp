import { describe, expect, it } from 'vitest';
import { parseJsonFieldDraft } from './parseJsonFieldDraft';

describe('parseJsonFieldDraft', () => {
  it('treats an empty draft as no value', () => {
    expect(parseJsonFieldDraft(' \n ')).toEqual({
      isValid: true,
      value: null,
    });
  });

  it('rejects malformed JSON instead of committing text', () => {
    expect(parseJsonFieldDraft('{broken')).toEqual({ isValid: false });
  });

  it('parses a complete value without changing its shape', () => {
    expect(parseJsonFieldDraft('{"enabled":true}')).toEqual({
      isValid: true,
      value: { enabled: true },
    });
  });
});
