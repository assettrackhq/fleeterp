import { Button } from '@/ui/input/button';
import { SettingsSection } from '@/ui/layout/settingsSection';
import { AccentSwatches } from '../../theme/components/AccentSwatches';
import { THEMES } from '../../theme/themes';
import { useThemeStore } from '../../theme/useThemeStore';

/**
 * The one panel on this page that is not workspace data: both settings are
 * per-device and never leave the browser, which is what the description says
 * out loud so nobody expects the choice to follow them to another machine.
 *
 * A swatch carries the `data-accent` it would switch to, so theme.css paints
 * it — no component here knows what colour "green" is.
 */
export const AppearancePanel = () => {
  const theme = useThemeStore((state) => state.theme);
  const setTheme = useThemeStore((state) => state.setTheme);

  return (
    <SettingsSection
      description="How this browser draws the application. Saved on this device only."
      title="Appearance"
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <fieldset>
          <legend className="text-label font-medium text-muted-foreground">
            Mode
          </legend>
          <div className="mt-2 flex flex-wrap gap-2">
            {THEMES.map(({ id, label, icon: Icon }) => (
              <Button
                key={id}
                onClick={() => setTheme(id)}
                size="sm"
                variant={theme === id ? 'default' : 'outline'}
              >
                <Icon />
                {label}
              </Button>
            ))}
          </div>
        </fieldset>

        <fieldset>
          <legend className="text-label font-medium text-muted-foreground">
            Accent
          </legend>
          <AccentSwatches className="mt-2" />
        </fieldset>
      </div>
    </SettingsSection>
  );
};
