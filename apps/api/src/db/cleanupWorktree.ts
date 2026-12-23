import postgres from 'postgres';

import {
  WORKTREE_ID,
  worktreeDatabaseUrl,
} from '../../../../scripts/worktreeEnv.mjs';

// No implicit cleanup ever runs in production, even with an empty config.
if (process.env.NODE_ENV === 'production') {
  throw new Error('Refusing to clean worktree databases in production');
}

if (process.env.DATABASE_URL || process.env.TEST_DATABASE_URL) {
  // The host below comes from the local documented development default.
  throw new Error('Refusing to clean explicitly configured databases');
}

// WORKTREE_PATH can reconstruct a removed worktree's owned database pair.
// Otherwise the repository root is used. Explicit URLs never supply a name.
const developmentUrl = worktreeDatabaseUrl();
const testUrl = worktreeDatabaseUrl(true);
const developmentName = new URL(developmentUrl).pathname.slice(1);
const testName = new URL(testUrl).pathname.slice(1);

// Check the full generated names, not just the user-controlled path or suffix.
if (
  developmentName !== `fleeterp_${WORKTREE_ID}` ||
  testName !== `${developmentName}_test`
) {
  throw new Error('Refusing to clean names which are not a worktree pair');
}

const maintenanceUrl = new URL(developmentUrl);
maintenanceUrl.pathname = '/postgres';
const maintenance = postgres(maintenanceUrl.toString(), { max: 1 });

try {
  for (const databaseName of [testName, developmentName]) {
    const identifier = `"${databaseName.replaceAll('"', '""')}"`;
    await maintenance.unsafe(
      `drop database if exists ${identifier} with (force)`,
    );
    process.stdout.write(`Dropped ${databaseName} if it existed.\n`);
  }
} finally {
  await maintenance.end();
}
