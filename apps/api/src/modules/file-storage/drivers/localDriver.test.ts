import { Buffer } from 'node:buffer';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { afterAll, describe, expect, it } from 'vitest';

import { localDriver } from './localDriver';

describe('local storage driver', () => {
  const root = mkdtemp(join(tmpdir(), 'fleeterp-storage-'));

  afterAll(async () => {
    await rm(await root, { recursive: true, force: true });
  });

  it('refuses a key that climbs out of the storage root', async () => {
    const driver = localDriver(await root);

    await expect(
      driver.write('../../etc/passwd', Buffer.from('x')),
    ).rejects.toThrow(/escapes the storage root/);
    await expect(driver.read('../outside')).rejects.toThrow(
      /escapes the storage root/,
    );
  });
});
