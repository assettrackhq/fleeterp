/**
 * API and file URLs are same-origin in production and development. The demo
 * alone names an unreachable origin so its browser-side server can intercept
 * requests and file or print links (src/demo/startDemo.ts).
 */
export const apiUrl = (path: string): string => {
  const origin =
    import.meta.env.VITE_DEMO === 'true' ? import.meta.env.VITE_API_URL : '';

  return `${origin}${path}`;
};
