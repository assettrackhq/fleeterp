import { PGlite } from '@electric-sql/pglite';
import { pg_trgm } from '@electric-sql/pglite/contrib/pg_trgm';

let database: PGlite | undefined;

/**
 * Opens the snapshot `demo/snapshot.ts` built, in memory. Every visitor gets
 * their own copy, and a reload starts again from the seed.
 */
export const openDemoDatabase = async (snapshot: Blob): Promise<void> => {
  database = await PGlite.create({
    loadDataDir: snapshot,
    extensions: { pg_trgm },
  });
};

/** The open database; `shims/dbClient.ts` reads it when the API first loads. */
export const demoDatabase = (): PGlite => {
  if (database === undefined) {
    throw new Error('The demo database is read before it was opened');
  }

  return database;
};
