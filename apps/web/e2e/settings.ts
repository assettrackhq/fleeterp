const apiPort = Number(process.env.E2E_API_PORT ?? 3100);
const webPort = Number(process.env.E2E_WEB_PORT ?? 5274);

/** One place for the ports, origins and account shared by setup and the app. */
export const browserTest = {
  adminEmail: 'browser-tests@fleeterp.example',
  adminPassword: 'fleeterp-browser-tests',
  apiOrigin: `http://127.0.0.1:${apiPort}`,
  databaseUrl:
    process.env.E2E_DATABASE_URL ??
    'postgres://fleeterp:fleeterp@127.0.0.1:5432/fleeterp_e2e_test',
  webOrigin: `http://127.0.0.1:${webPort}`,
  workspaceName: 'FleetERP Browser Tests',
  workspaceSlug: 'fleeterp-browser-tests',
} as const;
