/**
 * The screen the demo shows while it downloads its data and starts the API in
 * the page, which takes a few seconds on a good connection.
 *
 * Plain DOM, because it runs before React. Colours are literals for the same
 * reason the brand SVGs use them: the theme's tokens resolve against the
 * `.dark` class that React sets later, so the loader follows the system
 * colour scheme instead.
 */
const STYLE = `
#demo-loader {
  --loader-bg: #ffffff; --loader-fg: #1a181b; --loader-muted: #6b6a6f;
  --loader-track: #ececef; --loader-accent: #c65105;
  position: fixed; inset: 0; display: grid; place-items: center;
  background: var(--loader-bg); color: var(--loader-fg);
  font: 400 14px/1.43 ui-sans-serif, system-ui, sans-serif;
}
@media (prefers-color-scheme: dark) {
  #demo-loader {
    --loader-bg: #1a181b; --loader-fg: #e6e6e6; --loader-muted: #9a999e;
    --loader-track: #2c2a2e; --loader-accent: #e07a3a;
  }
}
#demo-loader main { width: min(20rem, calc(100vw - 2rem)); text-align: center; }
#demo-loader img { display: block; margin: 0 auto; width: 56px; height: 56px; border-radius: 14px; }
#demo-loader h1 { margin: 16px 0 2px; font-size: 18px; font-weight: 600; }
#demo-loader .sub { margin: 0 0 24px; color: var(--loader-muted); }
#demo-loader .track {
  position: relative; height: 4px; overflow: hidden;
  border-radius: 999px; background: var(--loader-track);
}
#demo-loader .bar {
  position: absolute; inset: 0 auto 0 0; width: 0;
  border-radius: inherit; background: var(--loader-accent);
  transition: width .2s ease-out;
}
#demo-loader[data-state="busy"] .bar {
  width: 35%; animation: demo-loader-slide 1.1s ease-in-out infinite;
}
@keyframes demo-loader-slide { from { left: -35%; } to { left: 100%; } }
@media (prefers-reduced-motion: reduce) {
  #demo-loader[data-state="busy"] .bar { animation: none; width: 100%; opacity: .5; }
}
#demo-loader .status { margin: 12px 0 0; min-height: 20px; color: var(--loader-muted); font-variant-numeric: tabular-nums; }
#demo-loader[data-state="failed"] .track { display: none; }
#demo-loader button {
  margin-top: 16px; padding: 8px 16px; border: 0; border-radius: 8px;
  background: var(--loader-accent); color: #fff; font: inherit; font-weight: 500; cursor: pointer;
}
#demo-loader button:focus-visible { outline: 2px solid var(--loader-accent); outline-offset: 2px; }
`;

const megabytes = (bytes: number) => (bytes / 1_000_000).toFixed(1);

export const showDemoLoader = (root: HTMLElement) => {
  root.innerHTML = `<style>${STYLE}</style>
<div id="demo-loader" data-state="busy" role="status" aria-live="polite">
  <main>
    <img src="/favicon.svg" alt="" />
    <h1>FleetERP</h1>
    <p class="sub">Live demo, running in your browser</p>
    <div class="track"><div class="bar"></div></div>
    <p class="status">Loading…</p>
  </main>
</div>`;

  const loader = root.querySelector<HTMLElement>('#demo-loader');
  const bar = root.querySelector<HTMLElement>('.bar');
  const status = root.querySelector<HTMLElement>('.status');

  if (loader === null || bar === null || status === null) {
    throw new Error('The demo loader did not render');
  }

  return {
    /** Determinate while the size is known; `total` is 0 when it is not. */
    progress: (loaded: number, total: number) => {
      if (total === 0) {
        status.textContent = `Downloading demo data… ${megabytes(loaded)} MB`;
        return;
      }

      loader.dataset.state = 'progress';
      bar.style.width = `${Math.min(100, (loaded / total) * 100)}%`;
      status.textContent = `Downloading demo data… ${megabytes(loaded)} / ${megabytes(total)} MB`;
    },
    step: (text: string) => {
      loader.dataset.state = 'busy';
      bar.style.width = '';
      status.textContent = text;
    },
    fail: () => {
      loader.dataset.state = 'failed';
      loader.setAttribute('role', 'alert');
      status.textContent =
        'The demo could not load its data. Check your connection and try again.';

      const retry = document.createElement('button');

      retry.type = 'button';
      retry.textContent = 'Try again';
      retry.addEventListener('click', () => window.location.reload());
      status.after(retry);
      retry.focus();
    },
  };
};
