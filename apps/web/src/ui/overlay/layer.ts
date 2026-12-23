import type { RefObject } from 'react';
import { createContext } from 'react';

export const DialogFocus = createContext<RefObject<HTMLElement | null>>({
  current: null,
});

/**
 * Popups portal into their containing dialog. This keeps nested menus in the
 * same focus and Escape stack instead of escaping to the document body.
 */
export const OverlayLayer = createContext<HTMLElement | null>(null);
