import { create } from 'zustand';

type CommandMenuStore = {
  isOpen: boolean;
  open: () => void;
  close: () => void;
  toggle: () => void;
};

/**
 * Cross-cutting UI flag: the menu is opened from a keyboard shortcut anywhere,
 * from the sidebar button, and from empty states. Threading that through props
 * would touch every screen.
 */
export const useCommandMenuStore = create<CommandMenuStore>()((set, get) => ({
  isOpen: false,
  open: () => set({ isOpen: true }),
  close: () => set({ isOpen: false }),
  toggle: () => set({ isOpen: !get().isOpen }),
}));
