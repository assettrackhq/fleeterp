import { expect, it } from 'vitest';
import { auth } from './auth';

it('keeps self-service disable available to ordinary members', () => {
  expect(auth.options.disabledPaths).not.toContain('/two-factor/disable');
});
