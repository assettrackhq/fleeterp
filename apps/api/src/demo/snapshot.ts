import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { seedDemo } from './seedDemo';

/**
 * Builds the database the public demo opens in the browser.
 *
 * PGlite is Postgres compiled to WebAssembly, so the demo runs the real
 * migrations, the real bootstrap and the real seed — served here over the
 * wire protocol, so those scripts connect to it exactly as they connect to
 * Postgres and need no demo branch of their own. The data directory is then
 * written out as one archive that `demo/database.ts` loads.
 *
 * Run: pnpm --filter @fleeterp/api demo:snapshot [out-file]
 */
const apiRoot = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const outFile = resolve(
  process.argv[2] ?? resolve(apiRoot, '../web/.demo/snapshot.tar.gz'),
);
const database = await seedDemo();

try {
  const archive = await database.dumpDataDir('gzip');

  await mkdir(dirname(outFile), { recursive: true });
  await writeFile(outFile, Buffer.from(await archive.arrayBuffer()));
  console.log(`Demo snapshot → ${outFile} (${archive.size} bytes)`);
} finally {
  await database.close();
}
