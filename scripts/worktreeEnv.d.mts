export const applyWorktreeEnv: (options?: {
  allowProduction?: boolean;
}) => void;
export const WORKTREE_ID: string;
export const isGeneratedWorktreeDatabase: () => boolean;
export const worktreeDatabaseUrl: (
  test?: boolean,
  options?: { path?: string },
) => string;
