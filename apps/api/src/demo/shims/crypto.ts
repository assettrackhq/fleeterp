// Stands in for lib/crypto.ts in the demo build. The only secret it guards is
// a workspace's SMTP password, and the demo sends no mail: what a visitor types
// there stays in their own browser either way.
const PREFIX = 'demo:';

export const encryptSecret = (plaintext: string): string =>
  `${PREFIX}${btoa(plaintext)}`;

export const decryptSecret = (value: string): string =>
  atob(value.slice(PREFIX.length));
