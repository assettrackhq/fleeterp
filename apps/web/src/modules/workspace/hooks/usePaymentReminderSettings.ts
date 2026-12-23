import {
  useMutation,
  useQueryClient,
  useSuspenseQuery,
} from '@tanstack/react-query';

import { orpc } from '@/lib/orpc';

export const usePaymentReminderSettings = () => {
  const query = useSuspenseQuery(
    orpc.workspace.paymentReminderSettings.queryOptions({ input: {} }),
  );
  const queryClient = useQueryClient();
  const mutation = useMutation(
    orpc.workspace.updatePaymentReminderSettings.mutationOptions({
      onSuccess: async () => {
        await queryClient.invalidateQueries({
          queryKey: orpc.workspace.paymentReminderSettings.queryKey({
            input: {},
          }),
        });
      },
    }),
  );

  return { settings: query.data, mutation };
};
