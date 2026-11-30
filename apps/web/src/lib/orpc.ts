import type { AppRouter } from '@fleeterp/api/router';
import { createORPCClient } from '@orpc/client';
import { RPCLink } from '@orpc/client/fetch';
import type { RouterClient } from '@orpc/server';
import { createTanstackQueryUtils } from '@orpc/tanstack-query';

const link = new RPCLink({
  url: `${import.meta.env.VITE_API_URL}/rpc`,
  fetch: (request, init) =>
    globalThis.fetch(request, { ...init, credentials: 'include' }),
});

export const client: RouterClient<AppRouter> = createORPCClient(link);

// `orpc.records.list.queryOptions({ input })` — typed query options with no
// hand-written query keys anywhere in the app.
export const orpc = createTanstackQueryUtils(client);

/**
 * The two arguments every cursor-paginated `infiniteOptions` call passes.
 *
 * The API pages on `(sort value, id)` and answers with `nextCursor: null` at
 * the end (`metadata/cursor.ts`), so the wiring is the same for a record list,
 * a report and an activity feed — and stating it once means a fourth list
 * cannot page slightly differently by accident.
 */
export const cursorPaging = {
  initialPageParam: undefined as string | undefined,
  getNextPageParam: (lastPage: { nextCursor: string | null }) =>
    lastPage.nextCursor ?? undefined,
};
