/**
 * The accents the application can be painted in.
 *
 * Only the id and the name it goes by are here: the hue and the chroma behind
 * each one live in `styles/theme.css`, next to the tokens they feed, and are
 * reached through `data-accent`. That keeps the rule this codebase holds to —
 * no colour outside the stylesheet — and it is why a swatch is an element
 * carrying its own `data-accent` rather than an inline style.
 */
export const ACCENTS = [
  { id: 'graphite', label: 'Graphite' },
  { id: 'green', label: 'Green' },
  { id: 'blue', label: 'Blue' },
  { id: 'teal', label: 'Teal' },
  { id: 'cyan', label: 'Cyan' },
  { id: 'orange', label: 'Orange' },
  { id: 'rose', label: 'Rose' },
  { id: 'violet', label: 'Violet' },
  { id: 'magenta', label: 'Magenta' },
] as const;

export type Accent = (typeof ACCENTS)[number]['id'];
