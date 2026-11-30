import { DEMO_ACCOUNT, DEMO_API_ORIGIN } from '@fleeterp/api/demo';

import snapshotUrl from '../../.demo/snapshot.tar.gz?url';
import { showDemoLoader } from './demoLoader';
import { setDemoServer } from './demoServer';
import { fetchSnapshot } from './fetchSnapshot';

/**
 * Starts the API in this page and signs the visitor in (see demoBuild.ts).
 *
 * The snapshot is about 12 MB, so a loader shows what the page is doing while
 * it loads; React replaces it when it renders. If the boot fails, the loader
 * turns into an error with a retry button instead of spinning for good.
 */
export const startDemo = async (root: HTMLElement) => {
  const loader = showDemoLoader(root);

  try {
    await boot(loader);
  } catch (error) {
    loader.fail();
    // Rethrown so the app does not render over the error and the console
    // still says what went wrong.
    throw error;
  }
};

const boot = async (loader: ReturnType<typeof showDemoLoader>) => {
  const [{ startDemoServer }, snapshot] = await Promise.all([
    import('@fleeterp/api/demo'),
    fetchSnapshot(snapshotUrl, loader.progress),
  ]);

  loader.step('Starting the database…');

  const server = await startDemoServer(snapshot);

  setDemoServer(server);

  // Everything the app sends to the API — oRPC, uploads — arrives here.
  const networkFetch = globalThis.fetch.bind(globalThis);

  globalThis.fetch = (input, init) => {
    const request = new Request(input, init);

    return request.url.startsWith(DEMO_API_ORIGIN)
      ? server.fetch(request)
      : networkFetch(request);
  };

  // Print and file links are plain anchors, which the browser would follow to
  // an origin that does not exist: open what the API answers instead.
  document.addEventListener(
    'click',
    (event) => {
      const anchor =
        event.target instanceof Element ? event.target.closest('a') : null;

      if (anchor === null || !anchor.href.startsWith(DEMO_API_ORIGIN)) return;

      event.preventDefault();

      const opened = window.open('', '_blank');

      void server.fetch(new Request(anchor.href)).then(async (response) => {
        const url = URL.createObjectURL(await response.blob());

        if (opened === null) window.location.assign(url);
        else opened.location.assign(url);
      });
    },
    { capture: true },
  );

  // Outside React's root, so it stays put on every screen.
  const badge = document.createElement('div');

  badge.textContent = 'Demo · your changes reset when you reload';
  badge.setAttribute('role', 'status');
  badge.style.cssText =
    'position:fixed;right:12px;bottom:12px;z-index:60;padding:4px 10px;border-radius:999px;font:12px system-ui;background:var(--foreground);color:var(--background);opacity:.85;pointer-events:none';
  document.body.append(badge);

  loader.step('Signing you in…');
  await server.signIn(DEMO_ACCOUNT.email, DEMO_ACCOUNT.password);
};
