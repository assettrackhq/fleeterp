import { createHash } from 'node:crypto';
import { existsSync, realpathSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const repoRoot = fileURLToPath(new URL('../', import.meta.url));
const envFile = fileURLToPath(new URL('../.env', import.meta.url));
const worktreePath = (path) => {
  const absolutePath = resolve(path);
  return existsSync(absolutePath) ? realpathSync(absolutePath) : absolutePath;
};
const hashWorktreePath = (path) =>
  createHash('sha256').update(path).digest('hex').slice(0, 10);
const worktreeId = hashWorktreePath(worktreePath(repoRoot));
const slot = Number.parseInt(worktreeId, 16) % 1000;
const redisDatabase = Number.parseInt(worktreeId, 16) % 16;

let generatedDatabase = false;
let applied = false;

const databaseUrlWithName = (url, name) => {
  const parsed = new URL(url);
  parsed.pathname = `/${name}`;
  return parsed.toString();
};

/**
 * Loads the root environment and supplies development defaults which are
 * stable for this worktree path. Production and explicit variables are untouched.
 */
export const applyWorktreeEnv = ({ allowProduction = false } = {}) => {
  if (applied) return;
  applied = true;

  if (existsSync(envFile)) process.loadEnvFile(envFile);
  if (!allowProduction && process.env.NODE_ENV === 'production') return;

  generatedDatabase = process.env.DATABASE_URL === undefined;
  process.env.DATABASE_URL ??= worktreeDatabaseUrl();
  process.env.REDIS_URL ??= `redis://localhost:6379/${redisDatabase}`;
  process.env.BULLMQ_PREFIX ??= `fleeterp-${worktreeId}`;
  process.env.AUTH_REDIS_PREFIX ??= `fleeterp-${worktreeId}:auth:`;
  const apiPort = process.env.PORT ?? String(3000 + slot);
  const webPort = process.env.WEB_PORT ?? String(5174 + slot);
  const authUrl = process.env.BETTER_AUTH_URL ?? `http://localhost:${apiPort}`;

  process.env.PORT = apiPort;
  process.env.WEB_PORT = webPort;
  process.env.BETTER_AUTH_URL = authUrl;
  process.env.WEB_ORIGIN ??= `http://localhost:${webPort}`;
  process.env.VITE_API_URL ??= authUrl;
};

/** The cleanup command uses WORKTREE_PATH after the directory is removed. */
export const WORKTREE_ID = hashWorktreePath(
  worktreePath(process.env.WORKTREE_PATH ?? repoRoot),
);

/** Whether db:prepare created rather than supplied this development database. */
export const isGeneratedWorktreeDatabase = () => generatedDatabase;

/** Development and test URLs always contain the id and end consistently. */
export const worktreeDatabaseUrl = (
  test = false,
  { path = process.env.WORKTREE_PATH ?? repoRoot } = {},
) => {
  const configured =
    process.env.DATABASE_URL ??
    'postgres://fleeterp:fleeterp@localhost:5432/fleeterp';
  const configuredName = new URL(configured).pathname.slice(1);
  const id = hashWorktreePath(worktreePath(path));
  const generatedName = `fleeterp_${id}`;
  const baseName =
    path !== repoRoot
      ? 'fleeterp'
      : configuredName === generatedName ||
          configuredName === `${generatedName}_test`
        ? 'fleeterp'
        : configuredName.replace(/_test$/, '');

  return databaseUrlWithName(
    configured,
    `${baseName}_${id}${test ? '_test' : ''}`,
  );
};
