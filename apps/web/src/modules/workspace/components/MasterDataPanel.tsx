import { Link } from '@tanstack/react-router';
import { ChevronRightIcon } from 'lucide-react';
import { resolveLucideIcon } from '@/ui/data-display/lucideIcon';
import { SettingsSection } from '@/ui/layout/settingsSection';
import { useReadableObjects } from '../../permissions/hooks/useReadableObjects';

/**
 * The lookup catalogues operational records point at. They live here rather
 * than in the sidebar because they are written a handful of times a year and
 * read constantly through the records that reference them — a permanent menu
 * row would cost more attention than the rare click it saves.
 *
 * Which objects appear is `menuGroup: 'masterData'` in the catalogue, so a new
 * lookup lands here without an edit to this file. `showInMenu` still applies:
 * a division belongs to one customer and is reached from that customer, so it
 * is a catalogue with no entry of its own.
 */
export const MasterDataPanel = () => {
  const catalogues = useReadableObjects().filter(
    (object) => object.showInMenu && object.menuGroup === 'masterData',
  );

  if (catalogues.length === 0) return null;

  return (
    <SettingsSection
      description="Lookup lists the operational records point at."
      title="Master data"
    >
      <ul className="grid gap-2 sm:grid-cols-2">
        {catalogues.map((object) => {
          const Icon = resolveLucideIcon(object.icon);

          return (
            <li key={object.id}>
              <Link
                className="group flex items-center gap-3 rounded-md border border-border px-3 py-2.5 transition-colors hover:border-primary/50 hover:bg-accent/40"
                params={{ objectSlug: object.namePlural }}
                to="/$objectSlug"
              >
                <Icon className="size-4 shrink-0 text-muted-foreground" />
                <span className="min-w-0 flex-1 truncate text-sm font-medium">
                  {object.labelPlural}
                </span>
                <ChevronRightIcon className="size-4 shrink-0 text-muted-foreground transition-transform duration-200 ease-out group-hover:translate-x-0.5" />
              </Link>
            </li>
          );
        })}
      </ul>
    </SettingsSection>
  );
};
