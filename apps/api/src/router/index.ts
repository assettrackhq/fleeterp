import { dashboardRouter } from './dashboard';
import { exportsRouter } from './exports';
import { importsRouter } from './imports';
import { jobFormRouter } from './jobForms';
import { membersRouter } from './members';
import { metadataRouter } from './metadata';
import { notificationsRouter } from './notifications';
import { printRouter } from './print';
import { recordsRouter } from './records';
import { reportsRouter } from './reports';
import { rolesRouter } from './roles';
import { salesRouter } from './sales';
import { sessionRouter } from './session';
import { simCardsRouter } from './simCards';
import { viewsRouter } from './views';
import { workspaceRouter } from './workspace';

// The single root router. Its type is imported by the web app — there is no
// generated client, no schema file, and nothing to keep in sync.
export const router = {
  session: sessionRouter,
  dashboard: dashboardRouter,
  jobForm: jobFormRouter,
  metadata: metadataRouter,
  records: recordsRouter,
  views: viewsRouter,
  reports: reportsRouter,
  workspace: workspaceRouter,
  members: membersRouter,
  roles: rolesRouter,
  simCards: simCardsRouter,
  sales: salesRouter,
  print: printRouter,
  notifications: notificationsRouter,
  exports: exportsRouter,
  imports: importsRouter,
};

export type AppRouter = typeof router;
