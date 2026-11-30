import { create } from 'zustand';

/**
 * How the sidebar is arranged for this person: collapsed to a rail or not, and
 * which menu groups they left open.
 *
 * It is the one kind of state that belongs in `localStorage` rather than in the
 * URL or on the server — a preference of this browser, not of this link and not
 * of this account. Every read and write is guarded: a private window or blocked
 * site data throws on access, and a sidebar that cannot remember its width must
 * still draw.
 */
const STORAGE_KEY = 'fleeterp.navigation';

type PersistedState = {
  isCollapsed: boolean;
  openGroups: Record<string, boolean>;
};

const EMPTY: PersistedState = { isCollapsed: false, openGroups: {} };

const read = (): PersistedState => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);

    if (raw === null) return EMPTY;

    const parsed: unknown = JSON.parse(raw);

    if (typeof parsed !== 'object' || parsed === null) return EMPTY;

    return {
      isCollapsed:
        'isCollapsed' in parsed && typeof parsed.isCollapsed === 'boolean'
          ? parsed.isCollapsed
          : false,
      openGroups:
        'openGroups' in parsed &&
        typeof parsed.openGroups === 'object' &&
        parsed.openGroups !== null
          ? (parsed.openGroups as Record<string, boolean>)
          : {},
    };
  } catch {
    return EMPTY;
  }
};

const write = (state: PersistedState): void => {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Nothing to do and nothing to tell the user: the sidebar works, it just
    // forgets.
  }
};

type NavigationStore = PersistedState & {
  /**
   * Below the width where the sidebar has a column of its own it becomes a
   * drawer over the screen. Deliberately not persisted, and deliberately not
   * the same flag as `isCollapsed`: a rail is a preference, an open drawer is a
   * thing you are in the middle of.
   */
  isDrawerOpen: boolean;
  openDrawer: () => void;
  closeDrawer: () => void;
  toggleCollapsed: () => void;
  /**
   * The caller passes the state it wants, not a flip: a group with nothing
   * stored is open when you are standing in it, and a flip of the stored value
   * would be a click that does nothing.
   */
  setGroupOpen: (label: string, isOpen: boolean) => void;
};

export const useNavigationStore = create<NavigationStore>()((set, get) => {
  // One place that writes, so the stored shape cannot drift from the state.
  const apply = (next: Partial<PersistedState>): void => {
    const { isCollapsed, openGroups } = { ...get(), ...next };

    write({ isCollapsed, openGroups });
    set(next);
  };

  return {
    ...read(),
    isDrawerOpen: false,
    openDrawer: () => set({ isDrawerOpen: true }),
    closeDrawer: () => set({ isDrawerOpen: false }),
    toggleCollapsed: () => apply({ isCollapsed: !get().isCollapsed }),
    setGroupOpen: (label, isOpen) =>
      apply({ openGroups: { ...get().openGroups, [label]: isOpen } }),
  };
});
