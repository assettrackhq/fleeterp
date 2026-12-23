import { describe, expect, it } from 'vitest';
import { cn } from './cn';

describe('cn', () => {
  it('merges custom font sizes separately from text colours', () => {
    expect(cn('bg-primary text-primary-foreground', 'text-body')).toBe(
      'bg-primary text-primary-foreground text-body',
    );
  });
});
