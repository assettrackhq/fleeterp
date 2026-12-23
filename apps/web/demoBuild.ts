import { fileURLToPath } from 'node:url';
import type { Plugin } from 'vite';

import { DEMO_API_ORIGIN } from '../api/src/demo/credentials';

const path = (relative: string) =>
  fileURLToPath(new URL(relative, import.meta.url));

/**
 * What the demo build swaps, by the file a module resolves to — so a relative
 * import and a `#/` one are caught alike. On the left, something a browser
 * cannot host; on the right, its stand-in (`apps/api/src/demo/shims/`).
 */
const SHIMS = new Map(
  Object.entries({
    '../api/src/db/client.ts': '../api/src/demo/shims/dbClient.ts',
    '../api/src/auth/rateLimitStorage.ts':
      '../api/src/demo/shims/rateLimitStorage.ts',
    '../api/src/auth/twoFactorPolicy.ts':
      '../api/src/demo/shims/twoFactorPolicy.ts',
    '../api/src/lib/env.ts': '../api/src/demo/shims/env.ts',
    '../api/src/lib/logger.ts': '../api/src/demo/shims/logger.ts',
    '../api/src/lib/requestCache.ts': '../api/src/demo/shims/requestCache.ts',
    '../api/src/lib/crypto.ts': '../api/src/demo/shims/crypto.ts',
    '../api/src/jobs/queues.ts': '../api/src/demo/shims/queues.ts',
    '../api/src/modules/print/pdf.ts': '../api/src/demo/shims/pdf.ts',
    '../api/src/modules/file-storage/fileStorage.ts':
      '../api/src/demo/shims/fileStorage.ts',
    './src/lib/authClient.ts': './src/demo/authClient.ts',
  }).map(([from, to]) => [path(from), path(to)]),
);

// Swapped by name, and only for the API's own imports: a dependency that
// reaches for Node is either not on the request path or shimmed above.
const API_IMPORTS = new Map([
  ['node:crypto', path('../api/src/demo/shims/nodeCrypto.ts')],
  ['node:buffer', path('../api/src/demo/shims/nodeBuffer.ts')],
  ['write-excel-file/node', path('../api/src/demo/shims/writeExcelFile.ts')],
]);

const API_SOURCE = path('../api/src/');
const REPO = path('../../');

/**
 * What the code itself says about Papua New Guinea — the currency a new line
 * defaults to, the tax's name, the examples in a form — restated for the demo,
 * which is in US dollars and Warsaw (apps/api/src/demo/rebrand.ts does the
 * same to the data).
 */
const CODE_REWRITES: [RegExp, string][] = [
  [/'PGK'/g, "'USD'"],
  [/e\.g\. PGK/g, 'e.g. USD'],
  [/Pacific\/Port_Moresby/g, 'Europe/Warsaw'],
  [/en-PG/g, 'en-US'],
  [/All prices are GST included/g, 'All prices include tax'],
  [/VAT \(GST 10%\)/g, 'Tax (10%)'],
  [/VAT \(GST\)/g, 'Tax'],
  [/\bGST\b/g, 'Tax'],
];

const isOwnSource = (id: string) =>
  id.startsWith(REPO) && !id.includes('/node_modules/') && /\.tsx?$/.test(id);

/**
 * `vite build --mode demo`: the public demo at demo.fleeterp.app.
 *
 * The same application, with the API running in the page on a seeded PGlite
 * database (apps/api/src/demo/) — so the demo is the product, not a mock of
 * it, and cannot drift from it. Nothing is sent anywhere: `VITE_API_URL` names
 * an origin that does not exist, and `src/demo/startDemo.ts` answers every
 * request to it.
 */
export const demoBuild = (): Plugin => ({
  name: 'fleeterp-demo',
  enforce: 'pre',
  config: () => {
    // Before Vite reads the environment, so these win over a local .env.
    process.env.VITE_DEMO = 'true';
    process.env.VITE_API_URL = DEMO_API_ORIGIN;
    process.env.WEB_ORIGIN = 'https://demo.fleeterp.app';
  },
  async resolveId(source, importer, options) {
    if (importer === undefined) return null;

    const byName = API_IMPORTS.get(source);

    if (byName !== undefined && importer.startsWith(API_SOURCE)) return byName;

    const resolved = await this.resolve(source, importer, {
      ...options,
      skipSelf: true,
    });

    return resolved === null ? null : (SHIMS.get(resolved.id) ?? null);
  },
  transform(code, id) {
    if (!isOwnSource(id)) return null;

    const rewritten = CODE_REWRITES.reduce(
      (text, [pattern, replacement]) => text.replace(pattern, replacement),
      code,
    );

    return rewritten === code ? null : { code: rewritten, map: null };
  },
  transformIndexHtml: (html) =>
    html.replaceAll(
      'FleetERP — Fleet operations',
      'Harbour Telematics — FleetERP Demo',
    ),
  // Cloudflare's static asset headers (the demo is served by wrangler.jsonc):
  // the same caching nginx gives the production image.
  generateBundle() {
    this.emitFile({
      type: 'asset',
      fileName: '_headers',
      source: [
        // The demo is the application, not a page to rank; a header rather
        // than a meta tag, so it covers the snapshot and the assets too.
        '/*',
        '  X-Robots-Tag: noindex, nofollow',
        '/assets/*',
        '  Cache-Control: public, max-age=31536000, immutable',
        '/sw.js',
        '  Cache-Control: no-cache',
        '/index.html',
        '  Cache-Control: no-cache',
        '',
      ].join('\n'),
    });
  },
});
