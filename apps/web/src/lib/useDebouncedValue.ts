import { useEffect, useState } from 'react';

/**
 * Trails a fast-changing value so a keystroke does not become a request.
 *
 * The command menu queries every object in the catalogue at once, so a six
 * letter search would otherwise be six round-trips per object.
 */
export const useDebouncedValue = <T>(value: T, delayMs = 150): T => {
  const [debounced, setDebounced] = useState(value);

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delayMs);

    return () => clearTimeout(timer);
  }, [value, delayMs]);

  return debounced;
};
