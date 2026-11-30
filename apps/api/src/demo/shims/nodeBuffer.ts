type Encoding = 'utf8' | 'base64' | 'base64url';

const toBase64 = (bytes: Uint8Array): string =>
  btoa(Array.from(bytes, (byte) => String.fromCharCode(byte)).join(''));

const fromBase64 = (text: string): Uint8Array =>
  Uint8Array.from(atob(text), (char) => char.charCodeAt(0));

/**
 * Stands in for `node:buffer` in the demo build, and for the global `Buffer`
 * the API reaches for without importing it. Only what the request path uses:
 * wrapping bytes, and utf8 ↔ base64url for list cursors.
 */
class DemoBuffer extends Uint8Array {
  override toString(encoding: Encoding = 'utf8'): string {
    if (encoding === 'utf8') return new TextDecoder().decode(this);

    const base64 = toBase64(this);

    return encoding === 'base64'
      ? base64
      : base64.replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
  }
}

const from = (
  value: string | ArrayBuffer,
  encoding: Encoding = 'utf8',
): DemoBuffer => {
  if (typeof value !== 'string') return new DemoBuffer(value);
  if (encoding === 'utf8') {
    return new DemoBuffer(new TextEncoder().encode(value));
  }

  return new DemoBuffer(
    fromBase64(value.replaceAll('-', '+').replaceAll('_', '/')),
  );
};

export const Buffer = { from };

globalThis.Buffer ??= Buffer as unknown as typeof globalThis.Buffer;
