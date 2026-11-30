import type { StorageDriver } from '#/modules/file-storage/drivers/storageDriver';

// Stands in for modules/file-storage/fileStorage.ts in the demo build: an
// upload lives in memory, for as long as the tab does — like every other change
// a visitor makes.
const files = new Map<string, Uint8Array>();

export const fileStorage: StorageDriver = {
  write: async (key, body) => {
    files.set(key, new Uint8Array(body));
  },
  read: async (key) => {
    const body = files.get(key);

    if (body === undefined) throw new Error(`No such file: ${key}`);

    return body as never;
  },
};

export const storageKeyFor = (workspaceId: string, fileId: string): string =>
  `${workspaceId}/${fileId}`;
