import { onError } from '@orpc/server';
import { RPCHandler } from '@orpc/server/fetch';

import { explainValidation } from './explainValidation';
import { router } from './index';

export const rpcHandler = new RPCHandler(router, {
  clientInterceptors: [onError(explainValidation)],
});
