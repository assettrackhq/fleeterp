import { Buffer } from 'node:buffer';

import { AwsClient } from 'aws4fetch';

import type { StorageDriver } from './storageDriver';

export type S3Config = {
  bucket: string;
  region: string;
  accessKeyId: string;
  secretAccessKey: string;
  endpoint?: string | undefined;
};

/**
 * An S3 bucket, or anything that speaks its API — MinIO, Cloudflare R2 —
 * through `S3_ENDPOINT`. Requests are SigV4-signed over `fetch` (aws4fetch)
 * rather than through the AWS SDK: two calls do not justify its weight.
 *
 * AWS is addressed virtual-hosted (`bucket.s3.region.amazonaws.com`); a custom
 * endpoint path-style (`endpoint/bucket/key`), which every compatible server
 * accepts.
 */
export const s3Driver = (config: S3Config): StorageDriver => {
  const client = new AwsClient({
    accessKeyId: config.accessKeyId,
    secretAccessKey: config.secretAccessKey,
    region: config.region,
    service: 's3',
  });

  const bucketUrl =
    config.endpoint === undefined
      ? `https://${config.bucket}.s3.${config.region}.amazonaws.com`
      : `${config.endpoint.replace(/\/+$/, '')}/${config.bucket}`;

  const send = async (
    method: 'GET' | 'PUT',
    key: string,
    body?: Buffer,
  ): Promise<Response> => {
    const url = `${bucketUrl}/${key.split('/').map(encodeURIComponent).join('/')}`;
    const response = await client.fetch(url, {
      method,
      ...(body === undefined ? {} : { body: new Uint8Array(body) }),
    });

    if (!response.ok) {
      // S3 explains itself in XML; its <Code> (NoSuchKey, AccessDenied) is
      // the part worth a log line.
      const code = /<Code>([^<]+)<\/Code>/.exec(await response.text())?.[1];

      throw new Error(
        `S3 ${method} ${key} failed: ${response.status}${code === undefined ? '' : ` ${code}`}`,
      );
    }

    return response;
  };

  return {
    write: async (key, body) => {
      await send('PUT', key, body);
    },
    read: async (key) =>
      Buffer.from(await (await send('GET', key)).arrayBuffer()),
  };
};
