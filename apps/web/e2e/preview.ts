import { preview } from 'vite';
import { browserTest } from './settings';

/** Production SPA plus the same-origin API forwards used by the deployment. */
await preview({
  configFile: new URL('../vite.config.ts', import.meta.url).pathname,
  preview: {
    host: '127.0.0.1',
    port: Number(new URL(browserTest.webOrigin).port),
    strictPort: true,
    proxy: {
      '^/(api|rpc|files|print)(/|$)': {
        target: browserTest.apiOrigin,
        changeOrigin: true,
      },
    },
  },
});
