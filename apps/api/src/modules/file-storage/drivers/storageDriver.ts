import type { Buffer } from 'node:buffer';

/**
 * What a storage backend has to do. Keys are chosen by the caller and are
 * opaque here; a driver only moves bytes.
 */
export type StorageDriver = {
  write: (key: string, body: Buffer) => Promise<void>;
  read: (key: string) => Promise<Buffer>;
};
