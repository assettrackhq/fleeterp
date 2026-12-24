import type { RecordRow } from '@fleeterp/contracts';
import { useQueryClient } from '@tanstack/react-query';
import { CheckCircle2Icon } from 'lucide-react';
import { toast } from 'sonner';
import { orpc } from '@/lib/orpc';
import { useObjectMetadata } from '@/modules/object-metadata/hooks/useObjectMetadata';
import { useUpdateRecord } from '@/modules/record-mutations/hooks/useUpdateRecord';
import { Button } from '@/ui/input/button';

/** Completing is a verified transition, not an ordinary status option. */
export const JobFormWorkflowAction = ({ record }: { record: RecordRow }) => {
  const object = useObjectMetadata('job-forms');
  const queryClient = useQueryClient();
  const mutation = useUpdateRecord();
  const completed = object.fields
    .find((field) => field.name === 'status')
    ?.options?.find((option) => option.value === 'completed');

  if (record.status !== 'programmed' || completed === undefined) return null;

  return (
    <Button
      disabled={mutation.isPending}
      onClick={() =>
        mutation.mutate(
          {
            objectName: 'job-forms',
            recordId: String(record.id),
            values: { status: completed.value },
          },
          {
            onSuccess: () => {
              toast.success('Job completed');
              void queryClient.invalidateQueries({
                queryKey: orpc.jobForm.key(),
              });
            },
          },
        )
      }
      size="sm"
    >
      <CheckCircle2Icon className="size-4" />
      Complete job
    </Button>
  );
};
