import { ORPCError, ValidationError } from '@orpc/server';
import { describe, expect, it } from 'vitest';

import { explainValidation } from './explainValidation';

const rejected = (messages: string[]) =>
  new ORPCError('BAD_REQUEST', {
    message: 'Input validation failed',
    cause: new ValidationError({
      message: 'Input validation failed',
      issues: messages.map((message) => ({ message, path: ['field'] })),
    }),
  });

const thrownBy = (error: unknown) => {
  try {
    explainValidation(error);
  } catch (thrown) {
    return thrown;
  }

  return undefined;
};

describe('explainValidation', () => {
  it('answers with what the schema said was wrong', () => {
    const thrown = thrownBy(
      rejected([
        'Enter a valid e-mail address',
        'Enter a valid e-mail address',
      ]),
    );

    expect(thrown).toBeInstanceOf(ORPCError);
    expect((thrown as ORPCError<string, unknown>).code).toBe('BAD_REQUEST');
    expect((thrown as Error).message).toBe('Enter a valid e-mail address');
  });

  it('joins several problems into one sentence each', () => {
    expect(
      (thrownBy(rejected(['Too short', 'Not a zone'])) as Error).message,
    ).toBe('Too short. Not a zone');
  });

  it('leaves any other error alone', () => {
    expect(thrownBy(new ORPCError('NOT_FOUND'))).toBeUndefined();
  });
});
