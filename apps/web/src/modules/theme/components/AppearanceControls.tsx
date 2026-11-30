import { cn } from '@/lib/cn';
import { Button } from '@/ui/input/button';
import { nextTheme, themeMeta } from '../themes';
import { useThemeStore } from '../useThemeStore';
import { AccentSwatches } from './AccentSwatches';

/**
 * Which surface and which accent, as one control small enough for a corner.
 *
 * The mode button cycles rather than toggles — there are three of them — and
 * says where it goes next, which is also what the icon shows.
 *
 * It sits on the sign-in screen because that is the first screen anyone sees,
 * and because both settings are per-device: someone on a shared machine can
 * set them before they have an account to store them against.
 */
export const AppearanceControls = ({ className }: { className?: string }) => {
  const theme = useThemeStore((state) => state.theme);
  const toggleTheme = useThemeStore((state) => state.toggle);
  const next = themeMeta(nextTheme(theme));
  const NextThemeIcon = next.icon;

  return (
    <div className={cn('flex items-center gap-2', className)}>
      <Button
        aria-label={`${next.label} mode`}
        onClick={toggleTheme}
        size="icon-sm"
        title={`${next.label} mode`}
        variant="ghost"
      >
        <NextThemeIcon />
      </Button>
      <span aria-hidden className="h-4 w-px bg-border" />
      <AccentSwatches className="gap-1.5" isCompact />
    </div>
  );
};
