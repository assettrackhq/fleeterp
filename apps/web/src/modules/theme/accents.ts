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
  { id: 'orange', label: 'Orange' },
  { id: 'green', label: 'Green' },
  { id: 'blue', label: 'Blue' },
  { id: 'violet', label: 'Violet' },
  { id: 'magenta', label: 'Magenta' },
  { id: 'graphite', label: 'Graphite' },
] as const;

export type Accent = (typeof ACCENTS)[number]['id'];
