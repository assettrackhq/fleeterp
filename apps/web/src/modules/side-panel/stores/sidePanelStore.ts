import { create } from 'zustand';

type SidePanelTarget = { objectName: string; recordId: string };

type SidePanelStore = {
  target: SidePanelTarget | null;
  open: (target: SidePanelTarget) => void;
  close: () => void;
};

/**
 * The record preview panel. Opened from a table row without leaving the list,
 * which is the interaction a dispatcher repeats a hundred times a day.
 */
export const useSidePanelStore = create<SidePanelStore>()((set) => ({
  target: null,
  open: (target) => set({ target }),
  close: () => set({ target: null }),
}));
