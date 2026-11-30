import { useNavigate } from '@tanstack/react-router';
import { PlusIcon, XIcon } from 'lucide-react';
import { useState } from 'react';
import { useDebouncedValue } from '@/lib/useDebouncedValue';
import { inSentence } from '@/modules/object-metadata/utils/inSentence';
import { resolveLucideIcon } from '@/ui/data-display/lucideIcon';
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
} from '@/ui/input/command';
import { Dialog, DialogContent, DialogTitle } from '@/ui/overlay/dialog';
import { useReadableObjects } from '../../permissions/hooks/useReadableObjects';
import { nextTheme, themeMeta } from '../../theme/themes';
import { useThemeStore } from '../../theme/useThemeStore';
import { useCommandMenuShortcut } from '../hooks/useCommandMenuShortcut';
import { useRecordSearch } from '../hooks/useRecordSearch';
import { useCommandMenuStore } from '../stores/commandMenuStore';
import { CommandRecordResults } from './CommandRecordResults';

/**
 * ⌘K. Two things it must do well: reach any object in one keystroke, and find a
 * record by name or number without first navigating to its list.
 */
export const CommandMenu = () => {
  const isOpen = useCommandMenuStore((state) => state.isOpen);
  const close = useCommandMenuStore((state) => state.close);
  const toggleTheme = useThemeStore((state) => state.toggle);
  const theme = useThemeStore((state) => state.theme);
  const next = themeMeta(nextTheme(theme));
  const NextThemeIcon = next.icon;
  const objects = useReadableObjects();
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebouncedValue(search);

  useCommandMenuShortcut();

  const records = useRecordSearch(objects, debouncedSearch, isOpen);

  const dismiss = () => {
    close();
    // A reopened menu starts empty; an hour-old search reappearing under the
    // cursor is never what the next ⌘K is for.
    setSearch('');
  };

  const go = (to: () => void) => {
    dismiss();
    to();
  };

  return (
    <Dialog
      onOpenChange={(open) => (open ? undefined : dismiss())}
      open={isOpen}
    >
      {/* Both paddings are turned off, not one: the dialog's own is responsive,
          and a leftover `sm:p-6` would frame the command list at desktop width. */}
      <DialogContent
        className="max-w-xl overflow-hidden p-0 sm:p-0"
        hasClose={false}
      >
        <DialogTitle className="sr-only">Command menu</DialogTitle>
        <Command>
          <CommandInput
            action={
              <button
                aria-label="Close search"
                className="flex size-7 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
                onClick={dismiss}
                type="button"
              >
                <XIcon className="size-4" />
              </button>
            }
            onValueChange={setSearch}
            placeholder="Search records, jump to a list…"
            value={search}
          />
          <CommandList>
            {!records.isFetching && <CommandEmpty>Nothing found</CommandEmpty>}

            <CommandRecordResults
              groups={records.groups}
              onSelect={(object, recordId) =>
                go(() =>
                  navigate({
                    to: '/$objectSlug/$recordId',
                    params: { objectSlug: object.namePlural, recordId },
                  }),
                )
              }
              search={search}
            />

            <CommandGroup heading="Go to">
              {objects.map((object) => {
                const Icon = resolveLucideIcon(object.icon);

                return (
                  <CommandItem
                    key={object.id}
                    onSelect={() =>
                      go(() =>
                        navigate({
                          to: '/$objectSlug',
                          params: { objectSlug: object.namePlural },
                        }),
                      )
                    }
                    value={object.labelPlural}
                  >
                    <Icon className="size-4" />
                    {object.labelPlural}
                  </CommandItem>
                );
              })}
            </CommandGroup>

            <CommandSeparator />

            <CommandGroup heading="Actions">
              {objects.map((object) => (
                <CommandItem
                  key={`create-${object.id}`}
                  onSelect={() =>
                    go(() =>
                      navigate({
                        to: '/$objectSlug',
                        params: { objectSlug: object.namePlural },
                        search: { create: true },
                      }),
                    )
                  }
                  value={`New ${object.labelSingular}`}
                >
                  <PlusIcon className="size-4" />
                  New {inSentence(object.labelSingular)}
                </CommandItem>
              ))}
              <CommandItem
                // The searchable value is what the item says, not a private
                // name for it: "switch to light" has to find this row.
                keywords={['theme', 'appearance', 'dark', 'light', 'soft']}
                onSelect={() => go(toggleTheme)}
                value={`Switch to ${next.label.toLowerCase()} mode`}
              >
                <NextThemeIcon className="size-4" />
                Switch to {next.label.toLowerCase()} mode
              </CommandItem>
            </CommandGroup>
          </CommandList>
        </Command>
      </DialogContent>
    </Dialog>
  );
};
