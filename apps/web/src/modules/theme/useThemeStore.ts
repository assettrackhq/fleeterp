import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { Accent } from './accents';
import { nextTheme, type Theme } from './themes';

type ThemeStore = {
  theme: Theme;
  accent: Accent;
  setTheme: (theme: Theme) => void;
  setAccent: (accent: Accent) => void;
  toggle: () => void;
};

/**
 * How the application looks is a per-device preference, not workspace data, so
 * it lives in localStorage. Both values are applied by `useApplyTheme` at the
 * app root — one writer, so nothing else has to know how Tailwind's dark
 * variant or the theme and accent attributes work.
 */
export const useThemeStore = create<ThemeStore>()(
  persist(
    (set, get) => ({
      theme: 'light',
      accent: 'orange',
      setTheme: (theme) => set({ theme }),
      setAccent: (accent) => set({ accent }),
      toggle: () => set({ theme: nextTheme(get().theme) }),
    }),
    { name: 'fleeterp-theme' },
  ),
);
