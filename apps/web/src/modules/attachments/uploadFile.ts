import type { FileValue } from '@fleeterp/contracts';

/**
 * Uploads one file and returns the value a `FILES` or `SIGNATURE` field stores.
 *
 * Deliberately a plain `fetch` rather than an oRPC call: a file is a stream and
 * a content type, and multipart is what browsers and servers already agree
 * about. `credentials: 'include'` carries the session cookie, which is the same
 * thing the RPC link does.
 */
export const uploadFile = async (file: File): Promise<FileValue> => {
  const body = new FormData();

  body.append('file', file);

  const response = await fetch(`${import.meta.env.VITE_API_URL}/files`, {
    method: 'POST',
    body,
    credentials: 'include',
  });

  const payload: unknown = await response.json();

  if (!response.ok) {
    const message =
      typeof payload === 'object' &&
      payload !== null &&
      'error' in payload &&
      typeof payload.error === 'string'
        ? payload.error
        : 'The upload failed';

    throw new Error(message);
  }

  return payload as FileValue;
};

/**
 * A stored file's URL. The value keeps an API path (`/files/<id>`) rather than
 * an absolute URL, so the same record renders against any deployment.
 */
export const fileUrl = (path: string): string =>
  path.startsWith('/') ? `${import.meta.env.VITE_API_URL}${path}` : path;
