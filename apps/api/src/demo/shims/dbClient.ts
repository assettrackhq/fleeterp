import { drizzle } from 'drizzle-orm/pglite';

import * as schema from '../../db/schema';
import { demoDatabase } from '../database';

// Stands in for db/client.ts in the demo build: the same schema and casing,
// over the PGlite instance `demo/database.ts` opened from the snapshot.
export const db = drizzle(demoDatabase(), { schema, casing: 'snake_case' });
