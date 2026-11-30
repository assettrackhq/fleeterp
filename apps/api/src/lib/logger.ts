import { pino } from 'pino';

import { env } from '#/lib/env';

/**
 * JSON in production, human-readable in development. Every line that describes
 * a request carries `requestId`, `workspaceId` and `userId` — an ERP support
 * question is almost always "what happened to this record, for this user, in
 * this workspace", and a log you cannot filter that way cannot answer it.
 */
export const logger = pino({
  level: env.NODE_ENV === 'production' ? 'info' : 'debug',
  transport:
    env.NODE_ENV === 'production'
      ? undefined
      : { target: 'pino-pretty', options: { colorize: true } },
  // Never log a credential, even if one reaches a log call by accident.
  redact: {
    paths: [
      'password',
      '*.password',
      'secret',
      '*.secret',
      'token',
      '*.token',
      'authorization',
      'req.headers.cookie',
    ],
    censor: '[redacted]',
  },
});
