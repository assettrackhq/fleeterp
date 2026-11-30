import { Buffer } from 'node:buffer';
import { createServer, type IncomingMessage } from 'node:http';
import type { AddressInfo } from 'node:net';

import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { s3Driver } from './s3Driver';

/**
 * Against a stand-in that answers the way S3 does, not a mock of the driver:
 * what is under test is the HTTP the driver sends — which URL, signed how —
 * and that a refusal surfaces instead of vanishing.
 */
describe('S3 storage driver', () => {
  const objects = new Map<string, Buffer>();
  const requests: IncomingMessage[] = [];

  const server = createServer((request, response) => {
    requests.push(request);
    const chunks: Buffer[] = [];

    request.on('data', (chunk: Buffer) => chunks.push(chunk));
    request.on('end', () => {
      const path = request.url ?? '';

      if (request.method === 'PUT') {
        objects.set(path, Buffer.concat(chunks));
        response.writeHead(200).end();
        return;
      }

      const body = objects.get(path);

      if (body === undefined) {
        response
          .writeHead(404, { 'content-type': 'application/xml' })
          .end('<Error><Code>NoSuchKey</Code></Error>');
        return;
      }

      response.writeHead(200).end(body);
    });
  });

  let endpoint = '';

  beforeAll(async () => {
    await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
    endpoint = `http://127.0.0.1:${(server.address() as AddressInfo).port}/`;
  });

  afterAll(async () => {
    await new Promise((done) => server.close(done));
  });

  const driver = () =>
    s3Driver({
      bucket: 'fleeterp',
      region: 'eu-north-1',
      accessKeyId: 'test-access-key',
      secretAccessKey: 'test-secret-key',
      endpoint,
    });

  it('writes and reads a key path-style under the bucket, signed', async () => {
    const bytes = Buffer.from('a job form photo');

    await driver().write('ws-1/file-1', bytes);

    expect(await driver().read('ws-1/file-1')).toEqual(bytes);
    expect(requests.map(({ method, url }) => `${method} ${url}`)).toEqual([
      'PUT /fleeterp/ws-1/file-1',
      'GET /fleeterp/ws-1/file-1',
    ]);
    expect(requests[0]?.headers.authorization).toMatch(
      /^AWS4-HMAC-SHA256 Credential=test-access-key\/\d{8}\/eu-north-1\/s3\/aws4_request, SignedHeaders=[^,]+, Signature=[0-9a-f]{64}$/,
    );
  });

  it("surfaces S3's refusal with its error code", async () => {
    await expect(driver().read('ws-1/missing')).rejects.toThrow(
      'S3 GET ws-1/missing failed: 404 NoSuchKey',
    );
  });
});
