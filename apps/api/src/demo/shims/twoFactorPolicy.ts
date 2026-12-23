/**
 * The public demo has a single seeded account and no personal authenticator.
 * Production resolves the role and enrollment on every request instead.
 */
export const requiresTwoFactor = () => false;
