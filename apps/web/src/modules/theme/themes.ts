import { CloudIcon, MoonIcon, SunIcon } from 'lucide-react';

/**
 * The surfaces the application can be drawn on.
 *
 * Light and dark are the two the colour tokens were written for. Soft is a
 * third: the same light palette with the canvas and the panels swapped round,
 * so cards read as sheets on a grey desk rather than as outlines on white. As
 * with the accents, nothing here knows a colour — `styles/theme.css` holds them
 * and is reached through `data-surface`.
 */
export const THEMES = [
  { id: 'light', label: 'Light', icon: SunIcon },
  { id: 'soft', label: 'Soft', icon: CloudIcon },
  { id: 'dark', label: 'Dark', icon: MoonIcon },
] as const;

export type Theme = (typeof THEMES)[number]['id'];

export const THEME_IDS = THEMES.map(({ id }) => id) as readonly Theme[];

/**
 * What the one-click control switches to. There are three modes and one
 * control, so it cycles rather than toggles, and both the label and the icon
 * name the destination rather than the current state.
 */
export const nextTheme = (theme: Theme): Theme => {
  const index = THEME_IDS.indexOf(theme);

  return THEME_IDS[(index + 1) % THEME_IDS.length] ?? 'light';
};

export const themeMeta = (theme: Theme) =>
  THEMES.find(({ id }) => id === theme) ?? THEMES[0];
