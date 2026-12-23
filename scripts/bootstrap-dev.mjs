/** biome-ignore-all lint/suspicious/noUndeclaredEnvVars: standalone setup is not a Turbo task. */
import { spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  applyWorktreeEnv,
  isGeneratedWorktreeDatabase,
} from './worktreeEnv.mjs';

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), '..');
const envFile = join(repoRoot, '.env');
const pnpm = process.platform === 'win32' ? 'pnpm.cmd' : 'pnpm';

applyWorktreeEnv();

const say = (message) => process.stdout.write(`${message}\n`);

const execute = (command, args, options = {}) => {
  const result = spawnSync(command, args, {
    cwd: repoRoot,
    encoding: 'utf8',
    stdio: 'inherit',
    ...options,
  });

  if (result.error !== undefined) throw result.error;
  if (result.status !== 0) {
    throw new Error(`${command} ${args.join(' ')} failed.`);
  }

  return result;
};

const createEnvironment = () => {
  if (existsSync(envFile)) {
    say('Keeping the existing .env');
    return;
  }

  let contents = readFileSync(join(repoRoot, '.env.example'), 'utf8');

  for (const key of ['BETTER_AUTH_SECRET', 'CREDENTIALS_ENCRYPTION_KEY']) {
    const placeholder = `${key}=replace-me`;
    if (!contents.includes(placeholder)) {
      throw new Error(`${placeholder} is missing from .env.example`);
    }
    contents = contents.replace(
      placeholder,
      `${key}=${randomBytes(32).toString('base64url')}`,
    );
  }

  try {
    // Exclusive creation also protects an existing file if two setups race.
    writeFileSync(envFile, contents, { flag: 'wx', mode: 0o600 });
    say('Created .env with generated secrets');
  } catch (error) {
    if (error.code === 'EEXIST') {
      say('Keeping the existing .env');
      return;
    }
    throw error;
  }
};

const checkDocker = () => {
  const docker = spawnSync('docker', ['info'], {
    cwd: repoRoot,
    stdio: 'ignore',
  });

  if (docker.error?.code === 'ENOENT') {
    throw new Error(
      'Docker is not installed. Install Docker with the Compose plugin, then try again.',
    );
  }
  if (docker.error !== undefined) throw docker.error;
  if (docker.status !== 0) {
    throw new Error(
      'Docker is not running or is not accessible. Start Docker and check that your user can access it, then try again.',
    );
  }

  execute('docker', ['compose', 'up', '--detach', '--wait']);
};

const bootstrapAdministrator = (adminEmail, adminPassword) => {
  const result = execute(pnpm, ['db:bootstrap'], {
    env: {
      ...process.env,
      ADMIN_EMAIL: adminEmail,
      ADMIN_PASSWORD: adminPassword,
    },
    stdio: ['inherit', 'pipe', 'pipe'],
  });

  process.stdout.write(result.stdout);
  process.stderr.write(result.stderr);

  const workspaceId = result.stdout.match(/WORKSPACE_ID=([^\s]+)/)?.[1];
  if (workspaceId === undefined) {
    throw new Error(
      'The administrator bootstrap did not return a workspace id.',
    );
  }

  return {
    created: result.stdout.includes(`Created user ${adminEmail}`),
    workspaceId,
  };
};

try {
  createEnvironment();

  say('Installing git hooks');
  execute(pnpm, ['hooks']);
  checkDocker();

  say('Applying database migrations');
  if (isGeneratedWorktreeDatabase()) {
    // The child below inherits DATABASE_URL, so preserve the local-generated
    // distinction here before prepareDevelopment sees an explicit URL.
    const { ensureDatabase } = await import(
      '../apps/api/src/db/ensureDatabase.ts'
    );
    await ensureDatabase(process.env.DATABASE_URL);
  }
  execute(pnpm, ['db:migrate']);

  const adminEmail = process.env.ADMIN_EMAIL ?? 'admin@example.com';
  const generatedPassword = randomBytes(24).toString('base64url');
  const adminPassword = process.env.ADMIN_PASSWORD ?? generatedPassword;
  const { created, workspaceId } = bootstrapAdministrator(
    adminEmail,
    adminPassword,
  );

  say('Loading sample data (existing records are kept)');
  execute(pnpm, ['db:seed'], {
    env: {
      ...process.env,
      WORKSPACE_ID: workspaceId,
      // Setup is never the destructive reset path, even if the caller exported it.
      SEED_RESET: '0',
    },
  });

  if (created) {
    say(
      `\nDevelopment sign-in at ${process.env.WEB_ORIGIN}:\n  Email: ${adminEmail}`,
    );
    if (process.env.ADMIN_PASSWORD === undefined) {
      say(`  Password: ${generatedPassword}`);
    }
  } else {
    say(
      `\nAdministrator ${adminEmail} already exists; its password was not changed.`,
    );
  }
  say('Start the application with: pnpm dev');
} catch (error) {
  console.error(`\nSetup failed: ${error.message}`);
  console.error(
    'Fix the error above and run pnpm bootstrap:dev again. The existing .env and database are not reset.',
  );
  process.exitCode = 1;
}
