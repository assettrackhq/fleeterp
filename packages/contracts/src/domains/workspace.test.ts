import { describe, expect, it } from 'vitest';
import { workspaceProfileUpdateSchema } from './workspace';

describe('workspace logo', () => {
  const schema = workspaceProfileUpdateSchema.shape.logoPath;

  it('accepts only an uploaded file reference or no logo', () => {
    expect(schema.safeParse(null).success).toBe(true);
    expect(
      schema.safeParse('/files/123e4567-e89b-42d3-a456-426614174000').success,
    ).toBe(true);
    expect(schema.safeParse('https://example.com/logo.png').success).toBe(
      false,
    );
    expect(schema.safeParse('/etc/passwd').success).toBe(false);
    expect(
      schema.safeParse('/files/------------------------------------').success,
    ).toBe(false);
  });
});
