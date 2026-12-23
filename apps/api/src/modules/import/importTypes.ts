import type { ImportError, ImportObjectName } from '@fleeterp/contracts';

import type { AnyRow } from '#/metadata/row';

export type ImportCell = {
  fieldName: string;
  column: string;
  value: string;
};

export type PreparedImportRow = {
  rowNumber: number;
  key: string;
  values: AnyRow;
  existing: AnyRow | undefined;
};

export type ImportValidation = {
  rows: PreparedImportRow[];
  errors: ImportError[];
  skippedCount: number;
  hasFileErrors: boolean;
};

export type ImportJobRecord = {
  id: string;
  workspaceId: string;
  objectName: ImportObjectName;
  fileName: string;
  status: 'running' | 'completed' | 'failed';
  duplicateMode: 'skip' | 'update';
  columns: unknown;
  rows: unknown;
  results: unknown;
  totalRows: number;
  createdCount: number;
  updatedCount: number;
  skippedCount: number;
  failedCount: number;
  startedAt: Date;
  completedAt: Date | null;
};
