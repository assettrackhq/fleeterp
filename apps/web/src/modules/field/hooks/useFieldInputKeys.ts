import type { KeyboardEvent } from 'react';

type Options = {
  onCommit: () => void;
  onCancel: () => void;
  // Multi-line inputs commit on ⌘/Ctrl+Enter, since Enter inserts a newline.
  requiresModifierToCommit?: boolean;
};

/**
 * One keyboard contract for every inline editor: Enter commits, Escape reverts.
 * A table where Escape sometimes saves is worse than one with no shortcuts.
 */
export const useFieldInputKeys = ({
  onCommit,
  onCancel,
  requiresModifierToCommit = false,
}: Options) => ({
  onKeyDown: (event: KeyboardEvent) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      onCancel();
      return;
    }

    if (event.key !== 'Enter') return;
    if (requiresModifierToCommit && !(event.metaKey || event.ctrlKey)) return;

    event.preventDefault();
    onCommit();
  },
});
