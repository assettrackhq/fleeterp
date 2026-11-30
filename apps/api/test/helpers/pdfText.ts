import { inflateSync } from 'node:zlib';

const inflated = (body: string): string => {
  try {
    return inflateSync(Buffer.from(body, 'latin1')).toString('latin1');
  } catch {
    // A font program or an image — compressed, but not text.
    return '';
  }
};

/**
 * The text a PDF draws, in drawing order and run together — enough to assert
 * what a page says without a PDF parser. pdfmake writes each run as hex
 * strings inside a `TJ` array, in the standard fonts' single-byte encoding.
 * A non-breaking space (what `Intl` puts after the kina sign) reads as a space.
 */
export const pdfText = (bytes: Buffer): string =>
  [...bytes.toString('latin1').matchAll(/stream\r?\n([\s\S]*?)\r?\nendstream/g)]
    .map(([, body]) => inflated(body ?? ''))
    .flatMap((content) =>
      [...content.matchAll(/\[(.*?)\] TJ/g)].map(([, run]) =>
        [...(run ?? '').matchAll(/<([0-9a-f]*)>/g)]
          .map(([, hex]) => Buffer.from(hex ?? '', 'hex').toString('latin1'))
          .join(''),
      ),
    )
    .join('')
    .replaceAll('\u00a0', ' ');
