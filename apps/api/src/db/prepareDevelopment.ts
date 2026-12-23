import {
  applyWorktreeEnv,
  isGeneratedWorktreeDatabase,
} from '../../../../scripts/worktreeEnv.mjs';

import { ensureDatabase } from './ensureDatabase';

applyWorktreeEnv();
const url = process.env.DATABASE_URL;

// Explicit URLs name existing databases, including production. Only the local
// database invented by worktreeEnv may be created automatically.
if (isGeneratedWorktreeDatabase() && url !== undefined) {
  await ensureDatabase(url);
}
