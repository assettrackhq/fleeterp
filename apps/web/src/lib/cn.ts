import { type ClassValue, clsx } from 'clsx';
import { extendTailwindMerge } from 'tailwind-merge';

const twMerge = extendTailwindMerge({
  extend: {
    theme: {
      // Keep this list in sync with theme.css's custom --text-* size tokens.
      // Without it, Tailwind Merge mistakes them for colours and removes foregrounds.
      text: [
        'micro',
        'tick',
        'caption',
        'label',
        'body',
        'field',
        'title',
        'heading',
        'figure',
        'stat',
        'hero',
      ],
    },
  },
});

export const cn = (...inputs: ClassValue[]): string => twMerge(clsx(inputs));
