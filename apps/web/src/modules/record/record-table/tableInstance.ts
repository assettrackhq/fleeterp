import type { RecordRow } from '@fleeterp/contracts';
import type { useTable } from '@tanstack/react-table';
import type { RecordTableFeatures } from './features';

/**
 * The table object `useTable` hands back, named so the header and the body can
 * take it as a prop without re-stating its two generic arguments.
 */
export type RecordTableInstance = ReturnType<
  typeof useTable<RecordTableFeatures, RecordRow>
>;
