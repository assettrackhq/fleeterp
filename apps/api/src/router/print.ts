import {
  emailDocumentResultSchema,
  emailDocumentSchema,
} from '@fleeterp/contracts';

import { emailDocument } from '#/modules/print/printService';
import { protectedProcedure, requireAnyPermission } from './base';
import { toWriteContext } from './context';

/**
 * Printed documents. The PDF itself is `GET /print/{object}/{id}`
 * (modules/print/routes.ts); what goes through the router is sending it.
 *
 * The gate admits anyone who may e-mail some document, and the service checks
 * the one this object needs — which of the two it is depends on the input.
 */
export const printRouter = {
  email: protectedProcedure
    .use(requireAnyPermission('sales.sendEmail', 'jobForm.sendEmail'))
    .input(emailDocumentSchema)
    .output(emailDocumentResultSchema)
    .handler(({ input, context }) =>
      emailDocument(toWriteContext(context), input),
    ),
};
