import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

/**
 * No component rendering: a snapshot of a table cell tells you the snapshot
 * changed. What is worth asserting here is the registry — the one table the
 * whole generic engine reads — and the pure helpers under it.
 */
export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  test: { environment: 'node', include: ['src/**/*.test.{ts,tsx}'] },
});
