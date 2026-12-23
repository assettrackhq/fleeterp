import postgres from 'postgres';

/** Creates a database on the URL's server if it does not exist yet. */
export const ensureDatabase = async (url: string): Promise<void> => {
  const databaseName = new URL(url).pathname.slice(1);
  if (databaseName === '') throw new Error('Database name is empty');

  const maintenanceUrl = new URL(url);
  maintenanceUrl.pathname = '/postgres';
  const maintenance = postgres(maintenanceUrl.toString(), { max: 1 });

  try {
    const existing = await maintenance`
      select 1 from pg_database where datname = ${databaseName}
    `;

    if (existing.length === 0) {
      await maintenance.unsafe(
        `create database "${databaseName.replaceAll('"', '""')}"`,
      );
    }
  } finally {
    await maintenance.end();
  }
};
