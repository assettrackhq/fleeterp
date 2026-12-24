import { Buffer } from 'node:buffer';
import { randomUUID } from 'node:crypto';
import { rm } from 'node:fs/promises';

import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import { type AuthContext, resolveAuthContext } from '#/auth/session';
import { db } from '#/db/client';
import { attachment } from '#/db/schema/attachment';
import { workspaceProfile } from '#/db/schema/workspaceProfile';
import { env } from '#/lib/env';
import {
  readAttachment,
  UploadError,
  uploadAttachment,
} from '#/modules/attachment/attachmentService';
import { attachmentRoutes } from '#/modules/attachment/routes';
import { fileStorage } from '#/modules/file-storage/fileStorage';
import { makeContract, makeCustomer } from '../helpers/fixtures';
import {
  createTestWorkspace,
  dropTestWorkspace,
  writeContextFor,
} from '../helpers/workspace';

vi.mock('#/auth/session', () => ({ resolveAuthContext: vi.fn() }));

const mockedResolveAuthContext = vi.mocked(resolveAuthContext);

describe('attachments', () => {
  let workspaceId: string;
  const otherWorkspaceId = randomUUID();
  const userId = randomUUID();

  beforeAll(async () => {
    workspaceId = await createTestWorkspace();
  });

  afterAll(async () => {
    for (const id of [workspaceId, otherWorkspaceId]) {
      await db.delete(attachment).where(eq(attachment.workspaceId, id));
      if (env.STORAGE_DRIVER === 'local') {
        await rm(`${env.STORAGE_LOCAL_PATH}/${id}`, {
          recursive: true,
          force: true,
        });
      }
    }
    await db
      .delete(workspaceProfile)
      .where(eq(workspaceProfile.workspaceId, workspaceId));
    await dropTestWorkspace(workspaceId);
  });

  const upload = (
    name = 'job-form.png',
    bytes = Buffer.from('not really a png'),
  ) =>
    uploadAttachment(workspaceId, userId, {
      name,
      type: 'image/png',
      bytes,
    });

  it('stores a file and returns the value a field keeps', async () => {
    const value = await upload();

    expect(value).toMatchObject({
      name: 'job-form.png',
      mimeType: 'image/png',
      sizeBytes: 16,
    });
    // An API path, not a filesystem path: the record survives a change of
    // storage driver.
    expect(value.path).toBe(`/files/${value.id}`);
  });

  it('reads the bytes back', async () => {
    const value = await upload('read-me.txt', Buffer.from('hello'));
    const found = await readAttachment(workspaceId, value.id);

    expect(found?.bytes.toString()).toBe('hello');
    expect(found?.name).toBe('read-me.txt');
  });

  it('does not serve another workspace a file', async () => {
    const value = await upload();

    expect(await readAttachment(otherWorkspaceId, value.id)).toBeNull();
  });

  it('answers a missing id the same way as another tenant id', async () => {
    expect(await readAttachment(workspaceId, randomUUID())).toBeNull();
  });

  const requestFile = (path: string, permissions: string[]) => {
    mockedResolveAuthContext.mockResolvedValue({
      userId,
      workspaceId,
      permissions: new Set(permissions),
      requiresTwoFactor: false,
      session: null,
    } satisfies AuthContext);

    return attachmentRoutes.request(path);
  };

  const uploadContractAttachment = async () => {
    const context = { ...writeContextFor(workspaceId), userId };
    const customer = await makeCustomer(context);
    const value = await upload('contract.txt', Buffer.from('contract file'));
    await makeContract(context, {
      customerId: customer.id,
      attachments: [value],
    });

    return value;
  };

  it('does not serve an attachment without read access to its record', async () => {
    const value = await uploadContractAttachment();

    const response = await requestFile(value.path, ['job-forms:read']);

    expect(response.status).toBe(404);
  });

  it('serves an attachment with read access to its record', async () => {
    const value = await uploadContractAttachment();

    const response = await requestFile(value.path, ['contracts:read']);

    expect(response.status).toBe(200);
    expect(await response.text()).toBe('contract file');
  });

  it('answers missing stored bytes as not found', async () => {
    const value = await uploadContractAttachment();
    const read = vi
      .spyOn(fileStorage, 'read')
      .mockRejectedValue(new Error('Stored bytes are unavailable'));

    try {
      const response = await requestFile(value.path, ['contracts:read']);

      expect(response.status).toBe(404);
    } finally {
      read.mockRestore();
    }
  });

  it('serves a company logo only to workspace settings readers', async () => {
    const value = await upload();
    await db
      .update(workspaceProfile)
      .set({ logoUrl: value.path })
      .where(eq(workspaceProfile.workspaceId, workspaceId));

    const allowed = await requestFile(value.path, ['workspace.read']);
    const denied = await requestFile(value.path, []);

    expect(allowed.status).toBe(200);
    expect(denied.status).toBe(404);
  });

  it('refuses an empty file', async () => {
    await expect(upload('empty.txt', Buffer.alloc(0))).rejects.toThrow(
      UploadError,
    );
  });

  it('refuses a file over the size limit', async () => {
    await expect(
      upload('huge.bin', Buffer.alloc(env.STORAGE_MAX_BYTES + 1)),
    ).rejects.toThrow(/larger than/);
  });

  it('gives a file with no type a safe default', async () => {
    const value = await uploadAttachment(workspaceId, userId, {
      name: 'unknown',
      type: '',
      bytes: Buffer.from('x'),
    });

    expect(value.mimeType).toBe('application/octet-stream');
  });
});
