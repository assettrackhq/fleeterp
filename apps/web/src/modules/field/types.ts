import type { FieldMetadata } from '@fleeterp/contracts/metadata';

export type FieldDisplayProps = {
  field: FieldMetadata;
  value: unknown;
};

export type FieldInputProps = {
  field: FieldMetadata;
  value: unknown;
  onChange: (value: unknown) => void;
  /**
   * Commits the edit. An input that changes and commits in one gesture — a
   * toggle, a select, a picker — passes the value it is committing: the
   * parent's draft state has not re-rendered yet inside that handler, so a
   * bare `onCommit()` there would save the value the field had before.
   * An input that commits on blur or Enter omits it and the draft is used.
   */
  onCommit: (value?: unknown) => void;
  onCancel: () => void;
  isReadOnly: boolean;
  autoFocus: boolean;
};
