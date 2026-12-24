import type { RecordRow } from '@fleeterp/contracts';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { UserPlusIcon } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { orpc } from '@/lib/orpc';
import { JobFormAssignmentDialog } from '@/modules/domains/job-form-assignment/JobFormAssignmentDialog';
import { JobFormWorkflowAction } from '@/modules/domains/job-form-assignment/JobFormWorkflowAction';
import { asRecord } from '@/modules/field/utils/valueGuards';
import { Button } from '@/ui/input/button';
import { useSession } from '../../../permissions/hooks/usePermission';
import { type ObjectAction, objectActionsFor } from '../objectActions';

export type RecordDetailActionsProps = {
  objectName: string;
  record: RecordRow;
};

type ActionButtonProps<TAction> = {
  action: TAction;
  objectName: string;
  recordId: string;
};

const RunButton = ({
  action,
  recordId,
}: ActionButtonProps<Extract<ObjectAction, { run: unknown }>>) => {
  const queryClient = useQueryClient();

  const mutation = useMutation({
    mutationFn: () => action.run(recordId),
    onSuccess: (message) => {
      toast.success(message);
      // The action wrote rows this page is showing and rows other pages are
      // showing — the document, what it raised, and the history of both.
      void queryClient.invalidateQueries({ queryKey: orpc.records.key() });
    },
    onError: (error: Error) => toast.error(error.message),
  });

  return (
    <Button
      disabled={mutation.isPending}
      onClick={() => mutation.mutate()}
      size="sm"
      variant={action.variant ?? 'default'}
    >
      <action.icon className="size-4" />
      {action.label}
    </Button>
  );
};

const LinkButton = ({
  action,
  recordId,
}: ActionButtonProps<Extract<ObjectAction, { href: unknown }>>) => (
  <Button asChild size="sm" variant={action.variant ?? 'default'}>
    <a href={action.href(recordId)} rel="noreferrer" target="_blank">
      <action.icon className="size-4" />
      {action.label}
    </a>
  </Button>
);

const DialogButton = ({
  action,
  objectName,
  recordId,
}: ActionButtonProps<Extract<ObjectAction, { Dialog: unknown }>>) => {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <>
      <Button
        onClick={() => setIsOpen(true)}
        size="sm"
        variant={action.variant ?? 'default'}
      >
        <action.icon className="size-4" />
        {action.label}
      </Button>
      {isOpen && (
        <action.Dialog
          objectName={objectName}
          onOpenChange={setIsOpen}
          recordId={recordId}
        />
      )}
    </>
  );
};

const ActionButton = (props: ActionButtonProps<ObjectAction>) => {
  const { action } = props;

  if ('run' in action) return <RunButton {...props} action={action} />;
  if ('href' in action) return <LinkButton {...props} action={action} />;

  return <DialogButton {...props} action={action} />;
};

/** Renders the action unless a record already points back at this one. */
const UnlessLinked = ({
  link,
  ...props
}: ActionButtonProps<ObjectAction> & {
  link: NonNullable<ObjectAction['unlessLinkedFrom']>;
}) => {
  const { data } = useQuery(
    orpc.records.list.queryOptions({
      input: {
        objectName: link.objectName,
        filters: [
          {
            id: `linked-${link.fieldName}`,
            fieldName: link.fieldName,
            operator: 'isAnyOf',
            value: [props.recordId],
          },
        ],
        limit: 1,
      },
    }),
  );

  // Hidden until the answer is in, so the button never flashes on and off.
  if (data === undefined || data.records.length > 0) return null;

  return <ActionButton {...props} />;
};

/**
 * The verbs for this object, if it has any. Most objects have none, and then
 * this renders nothing — the generic header is the whole header.
 */
export const RecordDetailActions = ({
  objectName,
  record,
}: RecordDetailActionsProps) => {
  const { permissions } = useSession();

  const [assignmentOpen, setAssignmentOpen] = useState(false);
  const recordDetails = asRecord(record.details);
  const assigneeIds = recordDetails?.assigneeIds;
  const assigned = Array.isArray(assigneeIds)
    ? assigneeIds.filter((id): id is string => typeof id === 'string')
    : [];

  const actions = objectActionsFor(objectName).filter(
    (action) =>
      action.isAvailable(record) && permissions.includes(action.permission),
  );

  const canAssign =
    objectName === 'job-forms' && permissions.includes('jobForm.assign');
  const hasWorkflowAction =
    objectName === 'job-forms' &&
    permissions.includes('jobForm.myJobs') &&
    permissions.includes('jobForm.complete') &&
    !permissions.includes('jobForm.readAll');
  if (actions.length === 0 && !canAssign && !hasWorkflowAction) return null;

  return (
    <div className="flex flex-wrap items-center gap-2 max-sm:w-full max-sm:[&_button]:min-h-11">
      {hasWorkflowAction ? <JobFormWorkflowAction record={record} /> : null}
      {canAssign ? (
        <>
          <Button
            onClick={() => setAssignmentOpen(true)}
            size="sm"
            variant="outline"
          >
            <UserPlusIcon className="size-4" />
            Assign
          </Button>
          {assignmentOpen ? (
            <JobFormAssignmentDialog
              assigneeIds={assigned}
              onClose={() => setAssignmentOpen(false)}
              open={assignmentOpen}
              recordId={String(record.id)}
            />
          ) : null}
        </>
      ) : null}
      {actions.map((action) =>
        action.unlessLinkedFrom === undefined ? (
          <ActionButton
            action={action}
            key={action.key}
            objectName={objectName}
            recordId={String(record.id)}
          />
        ) : (
          <UnlessLinked
            action={action}
            key={action.key}
            link={action.unlessLinkedFrom}
            objectName={objectName}
            recordId={String(record.id)}
          />
        ),
      )}
    </div>
  );
};
