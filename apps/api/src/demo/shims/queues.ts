import { ORPCError } from '@orpc/server';

// Stands in for jobs/queues.ts in the demo build. There is no Redis and no
// worker in a browser, so the two things that would be queued — mail and the
// billing run — say so instead of failing somewhere less legible.
const switchedOff = {
  add: () => {
    throw new ORPCError('PRECONDITION_FAILED', {
      message: 'Sending e-mail is switched off in the demo.',
    });
  },
};

export const mailQueue = switchedOff;
export const billingQueue = switchedOff;
export const MAIL_ATTEMPTS = 3;
export const BILLING_ACTOR_ID = '00000000-0000-0000-0000-000000000000';
