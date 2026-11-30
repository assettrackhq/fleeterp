import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { orpc } from '@/lib/orpc';

export const useCreateRecord = () => {
  const queryClient = useQueryClient();

  return useMutation(
    orpc.records.create.mutationOptions({
      onError: (error) => toast.error(error.message),
      onSuccess: () => {
        void queryClient.invalidateQueries({ queryKey: orpc.records.key() });
      },
    }),
  );
};
