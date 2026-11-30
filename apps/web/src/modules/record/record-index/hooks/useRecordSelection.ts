import type { RecordRow } from '@fleeterp/contracts';
import { useState } from 'react';

/**
 * Which rows are ticked. Selection is deliberately not in the URL: it is a
 * gesture inside one visit, not a way to describe a list to someone else.
 */
export const useRecordSelection = (records: RecordRow[]) => {
  const [selectedIds, setSelectedIds] = useState<ReadonlySet<string>>(
    new Set(),
  );

  return {
    selectedIds,
    clear: () => setSelectedIds(new Set()),
    toggle: (recordId: string) =>
      setSelectedIds((previous) => {
        const next = new Set(previous);

        if (!next.delete(recordId)) next.add(recordId);

        return next;
      }),
    toggleAll: () =>
      setSelectedIds((previous) =>
        previous.size === records.length
          ? new Set()
          : new Set(records.map((record) => record.id)),
      ),
  };
};
