import { z } from 'zod';

export const jobFormAssignInputSchema = z.object({
  jobFormId: z.uuid(),
  memberIds: z.array(z.uuid()).max(20),
});

export const jobFormAssignmentRowSchema = z.object({
  memberId: z.uuid(),
  userId: z.string(),
  name: z.string(),
});
export const jobFormAssigneesSchema = z.object({
  assignees: z.array(jobFormAssignmentRowSchema),
});
export const assignJobFormResultSchema = z.object({
  assignees: z.array(jobFormAssignmentRowSchema),
});
export const jobFormCandidatesSchema = z.array(jobFormAssignmentRowSchema);
export const recordIdInputSchema = z.object({ recordId: z.uuid() });
export type JobFormAssignmentRow = z.infer<typeof jobFormAssignmentRowSchema>;

export const myJobsInputSchema = z
  .object({ from: z.iso.date(), to: z.iso.date() })
  .refine(({ from, to }) => from <= to, {
    message: 'The end date must not be before the start date',
  });

export const myJobSchema = z.object({
  id: z.uuid(),
  recordNumber: z.string(),
  jobDate: z.iso.date().nullable(),
  type: z.string(),
  status: z.string(),
  statusLabel: z.string(),
  statusTone: z.enum([
    'active',
    'done',
    'progress',
    'pending',
    'danger',
    'inactive',
    'archived',
    'neutral',
  ]),
  task: z.string().nullable(),
  customer: z.string().nullable(),
  address: z.string().nullable(),
  city: z.string().nullable(),
  contactName: z.string().nullable(),
  phone: z.string().nullable(),
  vehicle: z.string().nullable(),
  makeModel: z.string().nullable(),
  legacyTechnician: z.string().nullable(),
});

export const myJobsPageSchema = z.object({ items: z.array(myJobSchema) });

export type JobFormAssignInput = z.infer<typeof jobFormAssignInputSchema>;
export type MyJobsInput = z.infer<typeof myJobsInputSchema>;
export type MyJob = z.infer<typeof myJobSchema>;
export type MyJobsPage = z.infer<typeof myJobsPageSchema>;
