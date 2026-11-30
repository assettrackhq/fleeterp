import { useMemo, useSyncExternalStore } from 'react';

/**
 * A media query as state.
 *
 * Almost everything about a width is a CSS class and belongs in one. This is
 * for the exception: below the phone breakpoint a list screen renders a card
 * per record instead of a table, and that is a different component with its own
 * virtualiser — a class cannot swap a scroll container.
 */
export const useMediaQuery = (query: string): boolean => {
  const list = useMemo(() => window.matchMedia(query), [query]);

  return useSyncExternalStore(
    (onChange) => {
      list.addEventListener('change', onChange);

      return () => list.removeEventListener('change', onChange);
    },
    () => list.matches,
  );
};

/** Narrower than Tailwind's `md`, which is where the sidebar stops being a column. */
export const COMPACT_QUERY = '(max-width: 767px)';
