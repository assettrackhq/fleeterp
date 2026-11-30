const ATTEMPTS = 3;

type OnProgress = (loaded: number, total: number) => void;

/**
 * Downloads the demo snapshot, reporting progress, and tries again when the
 * download fails. Chrome has been seen to fail this ~12 MB fetch with
 * `net::ERR_FAILED` while the same URL answers 200 everywhere else; a retry
 * that bypasses the HTTP cache gets through. Without the retry the page used
 * to stay on its loading text for good.
 */
export const fetchSnapshot = async (
  url: string,
  onProgress: OnProgress,
): Promise<Blob> => {
  let lastError: unknown;

  for (let attempt = 1; attempt <= ATTEMPTS; attempt += 1) {
    try {
      const response = await fetch(url, {
        cache: attempt === 1 ? 'default' : 'reload',
      });

      if (!response.ok) throw new Error(`Snapshot answered ${response.status}`);

      return await readWithProgress(response, onProgress);
    } catch (error) {
      lastError = error;
      await new Promise((resolve) => setTimeout(resolve, 500 * attempt));
    }
  }

  throw lastError;
};

const readWithProgress = async (
  response: Response,
  onProgress: OnProgress,
): Promise<Blob> => {
  if (response.body === null) return response.blob();

  // An encoded response's length counts the bytes on the wire, not the
  // decoded ones the reader sees, so it is no total for a progress bar.
  const total = response.headers.has('content-encoding')
    ? 0
    : Number(response.headers.get('content-length') ?? 0);

  // A reader rather than `for await`: Safari cannot iterate a stream.
  const reader = response.body.getReader();
  const chunks: Uint8Array<ArrayBuffer>[] = [];
  let loaded = 0;

  for (;;) {
    const { done, value } = await reader.read();

    if (done) break;

    chunks.push(value);
    loaded += value.byteLength;
    onProgress(loaded, total);
  }

  // The served type, as `response.blob()` would keep it: PGlite reads it to
  // decide whether to gunzip, and Vite's dev server has already decoded the
  // archive (`Content-Encoding: gzip`) where Cloudflare has not.
  return new Blob(chunks, { type: response.headers.get('content-type') ?? '' });
};
