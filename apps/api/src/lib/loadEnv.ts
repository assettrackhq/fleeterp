import { applyWorktreeEnv } from '../../../../scripts/worktreeEnv.mjs';

/**
 * Loads the repo-root `.env` before anything reads `process.env`, then fills
 * development-only URLs and ports with stable worktree-specific defaults.
 * Production and explicit environment variables are left untouched.
 */
applyWorktreeEnv();
