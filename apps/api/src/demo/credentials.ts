/**
 * The one account in the public demo. It is printed on the sign-in page, so
 * it is not a secret: the demo database lives in the visitor's own browser and
 * holds nothing but seed data.
 */
export const DEMO_ACCOUNT = {
  name: 'Morgan Vale',
  email: 'morgan.vale@harbourtelematics.example',
  password: 'fleeterp-demo',
  workspaceName: 'Harbour Telematics',
} as const;

/**
 * Where the demo build believes the API is (`VITE_API_URL` in apps/web/.env.demo).
 * Nothing answers there: the demo intercepts every request to it and serves it
 * in the page (`demo/browser.ts`).
 */
export const DEMO_API_ORIGIN = 'https://api.demo.invalid';
