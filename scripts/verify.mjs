import { spawnSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), '..');
const pnpm = process.platform === 'win32' ? 'pnpm.cmd' : 'pnpm';

const run = (command, args) => {
  const result = spawnSync(command, args, {
    cwd: repoRoot,
    encoding: 'utf8',
    stdio: 'inherit',
  });

  if (result.error !== undefined) throw result.error;
  if (result.status !== 0) process.exit(result.status ?? 1);
};

try {
  run(pnpm, ['--filter', '@fleeterp/web', 'build']);
  run(pnpm, ['doc-paths']);
  run(pnpm, ['max-lines']);
  run(pnpm, ['check']);
  run(pnpm, ['lint:deps']);
  run(pnpm, ['test']);
  run(pnpm, ['db:generate']);

  const status = spawnSync(
    'git',
    [
      'status',
      '--porcelain',
      '--',
      'apps/api/src/db/schema',
      'apps/api/src/db/migrations',
    ],
    {
      cwd: repoRoot,
      encoding: 'utf8',
    },
  );
  if (status.error !== undefined) throw status.error;
  if (status.status !== 0) process.exit(status.status ?? 1);
  if (status.stdout !== '') {
    process.stderr.write(status.stdout);
    console.error(
      'db/schema changed without a migration: run pnpm db:generate and commit it.',
    );
    process.exit(1);
  }

  run(pnpm, ['build']);
} catch (error) {
  console.error(`Verification failed: ${error.message}`);
  process.exitCode = 1;
}
