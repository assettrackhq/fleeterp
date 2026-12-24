import type { MyJobsInput, MyJobsPage } from '@fleeterp/contracts';
import { ORPCError } from '@orpc/server';
import { and, asc, eq, isNull, ne, or, sql } from 'drizzle-orm';
import { db } from '#/db/client';
import { member } from '#/db/schema/auth';
import { customer, customerContact } from '#/db/schema/customer';
import { jobForm } from '#/db/schema/jobForm';
import { taskType } from '#/db/schema/taskType';
import { getObject } from '#/metadata/metadataService';

/** Today's and future visits, without unrestricted record or pricing payloads. */
export async function listMyJobs(
  context: {
    workspaceId: string;
    userId: string;
    permissions: ReadonlySet<string>;
  },
  input: MyJobsInput,
): Promise<MyJobsPage> {
  if (!context.permissions.has('jobForm.myJobs')) {
    throw new ORPCError('FORBIDDEN');
  }
  const rows = await db
    .select({
      id: jobForm.id,
      recordNumber: jobForm.recordNumber,
      jobDate: jobForm.jobDate,
      type: jobForm.type,
      status: jobForm.status,
      vehicle: jobForm.vehicleNo,
      makeModel: jobForm.makeModel,
      legacyTechnician: jobForm.technician,
      task: taskType.name,
      customer: customer.businessName,
      address: customer.address,
      city: customer.city,
      contactName: sql<
        string | null
      >`coalesce((select c.name from ${customerContact} c where c.workspace_id = ${jobForm.workspaceId} and c.customer_id = ${jobForm.customerId} and c.deleted_at is null order by c.record_number limit 1), nullif(trim(concat_ws(' ', ${customer.firstName}, ${customer.lastName})), ''))`,
      phone: sql<
        string | null
      >`coalesce((select c.phone from ${customerContact} c where c.workspace_id = ${jobForm.workspaceId} and c.customer_id = ${jobForm.customerId} and c.deleted_at is null order by c.record_number limit 1), ${customer.phone})`,
    })
    .from(jobForm)
    .innerJoin(
      member,
      and(
        sql`${member.organizationId} = ${jobForm.workspaceId}::text`,
        eq(member.userId, context.userId),
        isNull(member.deactivatedAt),
        or(
          sql`${jobForm.details} -> 'assigneeIds' @> jsonb_build_array(${member.id})`,
          and(
            eq(member.id, member.userId),
            sql`${jobForm.details} -> 'assigneeIds' @> jsonb_build_array(${context.userId}::text)`,
          ),
        ),
      ),
    )
    .leftJoin(
      customer,
      and(
        eq(customer.workspaceId, jobForm.workspaceId),
        eq(customer.id, jobForm.customerId),
        isNull(customer.deletedAt),
      ),
    )
    .leftJoin(
      taskType,
      and(
        eq(taskType.workspaceId, jobForm.workspaceId),
        eq(taskType.id, jobForm.taskTypeId),
        isNull(taskType.deletedAt),
      ),
    )
    .where(
      and(
        eq(jobForm.workspaceId, context.workspaceId),
        isNull(jobForm.deletedAt),
        ne(jobForm.status, 'completed'),
        or(
          isNull(jobForm.jobDate),
          and(
            sql`${jobForm.jobDate} >= ${input.from}::date`,
            sql`${jobForm.jobDate} < ${input.to}::date + interval '1 day'`,
          ),
        ),
      ),
    )
    .orderBy(asc(jobForm.jobDate), asc(jobForm.recordNumber));

  const object = await getObject(context.workspaceId, 'job-forms');
  const options =
    object.fields.find((field) => field.name === 'status')?.options ?? [];
  return {
    items: rows.map((row) => {
      const status = options.find((option) => option.value === row.status);
      return {
        ...row,
        jobDate: row.jobDate?.toISOString().slice(0, 10) ?? null,
        statusLabel: status?.label ?? row.status,
        statusTone: status?.tone ?? 'neutral',
      };
    }),
  };
}
