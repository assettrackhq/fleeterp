import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';

import { env } from '#/lib/env';
import * as schema from './schema';

const queryClient = postgres(env.DATABASE_URL, { max: 10 });

export const db = drizzle(queryClient, { schema, casing: 'snake_case' });

/** Lets one-shot commands release this import's otherwise-idle connection pool. */
export const closeDatabase = async (): Promise<void> => {
  await queryClient.end();
};
