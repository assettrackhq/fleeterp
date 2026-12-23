import {
  activityPageSchema,
  activityQuerySchema,
  pickerPageSchema,
  recordCreateSchema,
  recordDeleteSchema,
  recordPageSchema,
  recordPickerQuerySchema,
  recordQuerySchema,
  recordUpdateSchema,
} from '@fleeterp/contracts';
import { z } from 'zod';

import { listActivity } from '#/metadata/activityService';
import { create, remove, update } from '#/metadata/recordMutationService';
import { picker } from '#/metadata/recordPicker';
import { getById, list } from '#/metadata/recordService';
import {
  protectedProcedure,
  requirePermission,
  requireRecordPermission,
} from './base';
import { toWriteContext } from './context';

/**
 * Three procedures answer every list screen, every relation picker and every
 * detail page, for every object in the catalogue.
 *
 * `workspaceId` is taken from the session in `authed` and never appears in an
 * input schema — a client cannot ask for another tenant's rows because there is
 * no parameter to ask with.
 *
 * Access is per object (`job-forms:update`), so its gate comes after `.input`,
 * where the object name has been validated. The membership gate before it
 * refuses a caller outside the workspace without reading their input at all.
 */
const recordProcedure = protectedProcedure.use(
  requirePermission('metadata.read'),
);

export const recordsRouter = {
  list: recordProcedure
    .input(recordQuerySchema)
    .use(requireRecordPermission('read'), (input) => input.objectName)
    .output(recordPageSchema)
    .handler(({ input, context }) =>
      list(context.workspaceId, input, toWriteContext(context)),
    ),

  get: recordProcedure
    .input(z.object({ objectName: z.string(), recordId: z.uuid() }))
    .use(requireRecordPermission('read'), (input) => input.objectName)
    .output(z.record(z.string(), z.unknown()))
    .handler(({ input, context }) =>
      getById(
        context.workspaceId,
        input.objectName,
        input.recordId,
        toWriteContext(context),
      ),
    ),

  picker: recordProcedure
    .input(recordPickerQuerySchema)
    .use(requireRecordPermission('read'), (input) => input.objectName)
    .output(pickerPageSchema)
    .handler(({ input, context }) =>
      picker(context.workspaceId, input, toWriteContext(context)),
    ),

  // Who changed this record, and to what. Gated like a read: anyone who may
  // see a record may see how it got that way.
  activity: recordProcedure
    .input(activityQuerySchema)
    .use(requireRecordPermission('read'), (input) => input.objectName)
    .output(activityPageSchema)
    .handler(({ input, context }) =>
      listActivity(context.workspaceId, input, toWriteContext(context)),
    ),

  create: recordProcedure
    .input(recordCreateSchema)
    .use(requireRecordPermission('create'), (input) => input.objectName)
    .output(z.record(z.string(), z.unknown()))
    .handler(({ input, context }) => create(toWriteContext(context), input)),

  update: recordProcedure
    .input(recordUpdateSchema)
    .use(requireRecordPermission('update'), (input) => input.objectName)
    .output(z.record(z.string(), z.unknown()))
    .handler(({ input, context }) => update(toWriteContext(context), input)),

  delete: recordProcedure
    .input(recordDeleteSchema)
    .use(requireRecordPermission('delete'), (input) => input.objectName)
    .output(z.object({ deletedCount: z.number().int() }))
    .handler(({ input, context }) => remove(toWriteContext(context), input)),
};
