import { fileURLToPath } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import { tanstackRouter } from '@tanstack/router-plugin/vite';
import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv } from 'vite';

import { applyWorktreeEnv } from '../../scripts/worktreeEnv.mjs';

import { demoBuild } from './demoBuild';

// One .env at the repo root serves both apps; without this Vite would look in
// apps/web and the development API target would silently be undefined.
const envDir = fileURLToPath(new URL('../../', import.meta.url));
// Load Vite's mode and local files before generating defaults. Assigning loadEnv
// first also lets the API's root .env parser see exactly the same values.

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, envDir, '');
  Object.assign(process.env, env);
  applyWorktreeEnv({ allowProduction: true });

  return {
    envDir,
    // `%WEB_ORIGIN%` in index.html resolves through this: og:image has to be an
    // absolute URL for the scrapers that read it, and the origin the API
    // already pins its CORS and cookies to is that URL. Naming the variable as
    // a prefix exposes that one, rather than duplicating it as VITE_WEB_ORIGIN
    // and waiting for the two to disagree.
    envPrefix: ['VITE_', 'WEB_ORIGIN'],
    plugins: [
      // `--mode demo`: the public demo, with the API in the page.
      mode === 'demo' && demoBuild(),
      // Must run before the React plugin so generated routes are transformed.
      tanstackRouter({ target: 'react', autoCodeSplitting: true }),
      react(),
      tailwindcss(),
    ],
    resolve: {
      alias: {
        '@': fileURLToPath(new URL('./src', import.meta.url)),
      },
    },
    server: {
      port: Number(env.WEB_PORT),
      // The API's CORS origin and the auth cookie are pinned to this exact
      // port. Falling back to the next free one would break sign-in in a way
      // that looks intermittent, so fail loudly instead.
      strictPort: true,
      // Match nginx's same-origin API routes. Only the dev server uses this
      // target; production browser requests never contain VITE_API_URL.
      proxy: {
        '^/(api|rpc|files|print)(/|$)': {
          target: env.VITE_API_URL ?? 'http://localhost:3000',
          changeOrigin: true,
        },
      },
    },
  };
});
