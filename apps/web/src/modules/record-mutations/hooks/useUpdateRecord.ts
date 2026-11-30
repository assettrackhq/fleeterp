import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { orpc } from '@/lib/orpc';
import { patchRecordInCaches } from '../utils/patchRecordInCaches';

type Snapshot = [readonly unknown[], unknown][];

/**
 * A partial write: only the fields that changed are sent, so two people editing
 * different columns of the same row do not overwrite each other.
 */
export const useUpdateRecord = () => {
  const queryClient = useQueryClient();

  return useMutation(
    orpc.records.update.mutationOptions({
      onMutate: async ({ recordId, values }) => {
        await queryClient.cancelQueries({ queryKey: orpc.records.key() });

        const snapshot: Snapshot = queryClient.getQueriesData({
          queryKey: orpc.records.key(),
        });

        patchRecordInCaches(queryClient, recordId, values);

        return { snapshot };
      },
      onError: (error, _variables, context) => {
        for (const [key, data] of context?.snapshot ?? []) {
          queryClient.setQueryData(key, data);
        }

        toast.error(error.message);
      },
      onSettled: () => {
        void queryClient.invalidateQueries({ queryKey: orpc.records.key() });
      },
    }),
  );
};
