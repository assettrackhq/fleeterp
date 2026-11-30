import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { orpc } from '@/lib/orpc';

/**
 * Soft delete — the row keeps existing with a `deletedAt`, because historical
 * documents reference records that are no longer in use.
 */
export const useDeleteRecords = () => {
  const queryClient = useQueryClient();

  return useMutation(
    orpc.records.delete.mutationOptions({
      onError: (error) => toast.error(error.message),
      onSuccess: ({ deletedCount }) => {
        toast.success(
          deletedCount === 1
            ? 'Record deleted'
            : `${deletedCount} records deleted`,
        );

        void queryClient.invalidateQueries({ queryKey: orpc.records.key() });
      },
    }),
  );
};
