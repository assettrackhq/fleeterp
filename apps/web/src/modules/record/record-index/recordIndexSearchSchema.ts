import { viewFilterSchema, viewSortSchema } from '@fleeterp/contracts/metadata';
import { z } from 'zod';

export const RECORD_LAYOUTS = ['table', 'board'] as const;

// URL is the source of truth for list state, so every view is a shareable
// link — the behaviour the legacy system got right and worth keeping.
export const recordIndexSearchSchema = z.object({
  viewId: z.uuid().optional(),
  filters: z.array(viewFilterSchema).optional(),
  sorts: z.array(viewSortSchema).optional(),
  search: z.string().optional(),
  // Column visibility travels in the URL too, so a shared link shows the same
  // columns the sender was looking at.
  hiddenFields: z.array(z.string()).optional(),
  cursor: z.string().optional(),
  // Deep link to the create dialog, so ⌘K "New customer" is one navigation.
  create: z.boolean().optional(),
  // A board is a renderer over the same query, so the layout is list state like
  // any other: shareable, bookmarkable, and back-button friendly.
  layout: z.enum(RECORD_LAYOUTS).optional(),
  groupBy: z.string().optional(),
});

export type RecordIndexSearch = z.infer<typeof recordIndexSearchSchema>;

export type RecordLayout = (typeof RECORD_LAYOUTS)[number];
