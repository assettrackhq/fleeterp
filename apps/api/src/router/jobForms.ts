import {
  assignJobFormResultSchema,
  jobFormAssigneesSchema,
  jobFormAssignInputSchema,
  jobFormCandidatesSchema,
  myJobsInputSchema,
  myJobsPageSchema,
  recordIdInputSchema,
} from '@fleeterp/contracts';
import { z } from 'zod';

import {
  assignJobForm,
  listAssignableMembers,
  listJobAssignees,
  listMyJobs,
} from '#/modules/job-form/assignment';
import { protectedProcedure, requirePermission } from './base';
import { toWriteContext } from './context';

export const jobFormRouter = {
  assign: protectedProcedure
    .use(requirePermission('jobForm.assign'))
    .input(jobFormAssignInputSchema)
    .output(assignJobFormResultSchema)
    .handler(({ input, context }) =>
      assignJobForm(toWriteContext(context), input.jobFormId, input.memberIds),
    ),

  assignees: protectedProcedure
    .use(requirePermission('jobForm.assign'))
    .input(recordIdInputSchema)
    .output(jobFormAssigneesSchema)
    .handler(({ input, context }) =>
      listJobAssignees(context.workspaceId, input.recordId),
    ),

  memberOptions: protectedProcedure
    .use(requirePermission('jobForm.assign'))
    .input(z.object({}))
    .output(jobFormCandidatesSchema)
    .handler(({ context }) => listAssignableMembers(context.workspaceId)),

  list: protectedProcedure
    .use(requirePermission('jobForm.myJobs'))
    .input(myJobsInputSchema)
    .output(myJobsPageSchema)
    .handler(({ input, context }) =>
      listMyJobs(toWriteContext(context), input),
    ),
};
