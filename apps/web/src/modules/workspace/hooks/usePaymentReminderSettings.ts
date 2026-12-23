import { useMutation, useSuspenseQuery } from '@tanstack/react-query';

import { orpc } from '@/lib/orpc';

export const usePaymentReminderSettings = () => {
  const query = useSuspenseQuery(
    orpc.workspace.paymentReminderSettings.queryOptions({ input: {} }),
  );
  const mutation = useMutation(
    orpc.workspace.updatePaymentReminderSettings.mutationOptions(),
  );

  return { settings: query.data, mutation };
};
