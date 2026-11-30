import { useEffect } from 'react';
import { useCommandMenuStore } from '../stores/commandMenuStore';

/**
 * ⌘K from anywhere. The shortcut is global, so the listener belongs to the
 * document rather than to any element React renders.
 */
export const useCommandMenuShortcut = () => {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'k' && (event.metaKey || event.ctrlKey)) {
        event.preventDefault();
        useCommandMenuStore.getState().toggle();
      }
    };

    document.addEventListener('keydown', onKeyDown);

    return () => document.removeEventListener('keydown', onKeyDown);
  }, []);
};
