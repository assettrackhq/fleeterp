import { useEffect } from 'react';
import { useThemeStore } from './useThemeStore';

/**
 * One effect, at the root, syncing the stored look onto the document. This is
 * a legitimate effect: it touches something React does not own.
 *
 * The theme is written twice over. `data-theme` is what the stylesheet reads,
 * and the `dark` class is what Tailwind's own `dark:` variant needs — the
 * utilities in components depend on it, so it cannot be dropped in favour of
 * the attribute.
 */
export const useApplyTheme = (): void => {
  const theme = useThemeStore((state) => state.theme);
  const accent = useThemeStore((state) => state.accent);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    document.documentElement.dataset.theme = theme;
    document.documentElement.dataset.accent = accent;
  }, [theme, accent]);
};
