import { CheckIcon } from 'lucide-react';
import { cn } from '@/lib/cn';
import { ACCENTS } from '../accents';
import { useThemeStore } from '../useThemeStore';

export type AccentSwatchesProps = {
  /** The row that sits in a toolbar rather than in a settings panel. */
  isCompact?: boolean;
  className?: string;
};

/**
 * The accents, as buttons that paint themselves.
 *
 * Each swatch carries the `data-accent` it would switch to, and theme.css
 * colours it from that — so no component here knows what "green" is, and the
 * palette stays in the one file allowed to hold colours.
 */
export const AccentSwatches = ({
  isCompact = false,
  className,
}: AccentSwatchesProps) => {
  const accent = useThemeStore((state) => state.accent);
  const setAccent = useThemeStore((state) => state.setAccent);

  return (
    <div className={cn('flex flex-wrap items-center gap-2', className)}>
      {ACCENTS.map(({ id, label }) => (
        <button
          aria-label={label}
          aria-pressed={accent === id}
          className={cn(
            'accent-swatch flex items-center justify-center rounded-full ring-offset-2 ring-offset-card transition-transform',
            isCompact ? 'size-5' : 'size-7',
            accent === id ? 'ring-2 ring-foreground' : 'hover:scale-110',
          )}
          data-accent={id}
          key={id}
          onClick={() => setAccent(id)}
          title={label}
          type="button"
        >
          {accent === id && (
            <CheckIcon
              className={cn(
                'text-primary-foreground',
                isCompact ? 'size-3' : 'size-4',
              )}
            />
          )}
        </button>
      ))}
    </div>
  );
};
