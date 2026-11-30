import { createContext } from 'react';

export type EditingCell = { recordId: string; fieldName: string };

/**
 * Cell-level concerns the column definitions must not carry.
 *
 * Columns are generated from metadata and memoised; threading the editing cell
 * or the selection through them would rebuild every column on each keystroke.
 * A context keeps the columns stable and lets one cell re-render.
 */
export type RecordTableController = {
  editingCell: EditingCell | null;
  canEdit: boolean;
  startEditing: (cell: EditingCell) => void;
  cancelEditing: () => void;
  commitEditing: (cell: EditingCell, value: unknown) => void;
  selectedIds: ReadonlySet<string>;
  toggleSelected: (recordId: string) => void;
  onDelete: ((recordIds: string[]) => void) | null;
  onOpen: (recordId: string) => void;
  onPreview: (recordId: string) => void;
};

export const RecordTableContext = createContext<RecordTableController | null>(
  null,
);
