import type { DemoServer } from '@fleeterp/api/demo';

let server: DemoServer | undefined;

export const setDemoServer = (value: DemoServer) => {
  server = value;
};

/** The API running in this page; `startDemo` opens it before the app renders. */
export const demoServer = (): DemoServer => {
  if (server === undefined) throw new Error('The demo API is not running');

  return server;
};
