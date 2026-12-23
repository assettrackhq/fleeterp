import { createContext } from 'react';

/**
 * Popups portal into their containing dialog. This keeps nested menus in the
 * same focus and Escape stack instead of escaping to the document body.
 */
export const OverlayLayer = createContext<HTMLElement | null>(null);
