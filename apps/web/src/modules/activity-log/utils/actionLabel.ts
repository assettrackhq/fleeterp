import type { ActivityEntry } from '@fleeterp/contracts';

/** How a logged action reads in a sentence: "Ilya edited Fleet 3". */
export const ACTION_LABEL: Record<ActivityEntry['action'], string> = {
  created: 'created',
  updated: 'edited',
  deleted: 'deleted',
};
