import { ORPCError, ValidationError } from '@orpc/server';

/**
 * A rejected input says what was wrong with it. oRPC answers every schema
 * failure with "Input validation failed"; the messages the contracts write —
 * "Enter a valid e-mail address" — are what a person can act on, so those are
 * what the client's toast shows. The code, status and cause are unchanged.
 */
export const explainValidation = (error: unknown) => {
  if (
    error instanceof ORPCError &&
    error.code === 'BAD_REQUEST' &&
    error.cause instanceof ValidationError
  ) {
    const messages = [
      ...new Set(error.cause.issues.map((issue) => issue.message)),
    ];

    throw new ORPCError('BAD_REQUEST', {
      message: messages.join('. ') || error.message,
      data: error.data,
      cause: error.cause,
    });
  }
};
