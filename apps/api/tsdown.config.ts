import { createRequire } from 'node:module';
import { dirname } from 'node:path';

import { defineConfig } from 'tsdown';

// Native, optional and required inside a try: msgpackr falls back to its
// JavaScript decoder when the binary is not there.
const OPTIONAL_NATIVE = ['msgpackr-extract'];

// pdfkit requires the standard fonts' metrics at run time from
// `./standard-fonts/` next to its own code — in the bundle, next to the chunk it
// lands in. It is pdfmake's dependency, not ours, so it is found from there.
const fromPdfmake = createRequire(
  createRequire(import.meta.url).resolve('pdfmake'),
);
const pdfkitFonts = dirname(
  fromPdfmake.resolve('pdfkit/standard-fonts/Helvetica'),
);

// unicode-properties (pdfkit → fontkit) reads its trie with
// `readFileSync(new URL('./data.trie', import.meta.url))`, which in the bundle
// is the chunk's own directory.
const unicodeTrie = createRequire(
  createRequire(fromPdfmake.resolve('pdfkit')).resolve('fontkit'),
).resolve('unicode-properties/data.trie');

/**
 * The production build: one bundle per process the image runs, with every
 * dependency inside it, so the image carries no `node_modules` at all — only
 * what the code reaches, not what a package manager resolves (better-auth's
 * optional peers alone would bring vitest and drizzle-kit).
 *
 * Production only: in development the logger hands off to pino-pretty in a
 * worker thread, which a bundle does not carry. `pnpm dev` runs the source.
 */
export default defineConfig({
  entry: {
    index: 'src/index.ts',
    worker: 'src/jobs/worker.ts',
    migrate: 'src/db/migrate.ts',
    bootstrap: 'src/db/bootstrap.ts',
  },
  platform: 'node',
  deps: {
    alwaysBundle: (id) => !OPTIONAL_NATIVE.includes(id),
    neverBundle: OPTIONAL_NATIVE,
    // The only import left in the output, loaded in a try by better-auth's
    // tracing: a dependency that slips out of the bundle fails the build.
    onlyImport: ['@opentelemetry/api'],
    onlyBundle: false,
  },
  // `__dirname` for the CommonJS inside.
  shims: true,
  copy: [
    // `migrate` resolves `./migrations` next to itself, in src/db and in dist.
    { from: 'src/db/migrations', to: 'dist' },
    { from: pdfkitFonts, to: 'dist' },
    { from: unicodeTrie, to: 'dist' },
  ],
});
