import {
  simBatchActionSchema,
  simBatchCancelSchema,
  simBatchRequestSchema,
  simBatchResultSchema,
  simBatchSendResultSchema,
} from '@fleeterp/contracts';
import { cancelBatch } from '#/modules/sim-card/batchCancel';
import { sendBatchRequest } from '#/modules/sim-card/batchMail';
import { postReceive } from '#/modules/sim-card/receivePosting';
import {
  postActivation,
  postDeactivation,
} from '#/modules/sim-card/requestPosting';
import { protectedProcedure, requirePermission } from './base';
import { toWriteContext } from './context';

/**
 * The actions the generic record router cannot express: each one writes rows in
 * a second table, so it is a transaction with a name rather than an update.
 *
 * `simCard.post` guards all of them at the router, and the service checks it
 * again — the service is what a job or a script would call, and a permission
 * enforced only at the edge is a permission one caller can skip.
 */
export const simCardsRouter = {
  postReceive: protectedProcedure
    .use(requirePermission('simCard.post'))
    .input(simBatchActionSchema)
    .output(simBatchResultSchema)
    .handler(({ input, context }) =>
      postReceive(toWriteContext(context), input.batchId),
    ),

  postActivation: protectedProcedure
    .use(requirePermission('simCard.post'))
    .input(simBatchActionSchema)
    .output(simBatchResultSchema)
    .handler(({ input, context }) =>
      postActivation(toWriteContext(context), input.batchId),
    ),

  postDeactivation: protectedProcedure
    .use(requirePermission('simCard.post'))
    .input(simBatchActionSchema)
    .output(simBatchResultSchema)
    .handler(({ input, context }) =>
      postDeactivation(toWriteContext(context), input.batchId),
    ),

  sendRequest: protectedProcedure
    .use(requirePermission('simCard.sendRequest'))
    .input(simBatchRequestSchema)
    .output(simBatchSendResultSchema)
    .handler(({ input, context }) =>
      sendBatchRequest(
        toWriteContext(context),
        input.objectName,
        input.batchId,
      ),
    ),

  cancelBatch: protectedProcedure
    .use(requirePermission('simCard.post'))
    .input(simBatchCancelSchema)
    .output(simBatchResultSchema)
    .handler(({ input, context }) =>
      cancelBatch(toWriteContext(context), input.objectName, input.batchId),
    ),
};
