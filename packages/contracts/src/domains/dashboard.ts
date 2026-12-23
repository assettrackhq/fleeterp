import { z } from 'zod';
import { SELECT_OPTION_TONES } from '../metadata/objectMetadata';
import { onboardingSchema } from './onboarding';

/**
 * The dashboard is one read: a screen that opens with eight spinners is a
 * screen nobody waits for. Every number on it is a grouped count the database
 * answers from an index, so the whole page is cheaper than the first page of
 * any list.
 *
 * Statuses arrive with the label and tone of the field they were counted on,
 * for the same reason a report borrows its columns — rename a status and the
 * dashboard renames with it.
 */
export const statusCountSchema = z.object({
  value: z.string(),
  label: z.string(),
  tone: z.enum(SELECT_OPTION_TONES),
  count: z.number(),
});

export const objectBreakdownSchema = z.object({
  objectName: z.string(),
  label: z.string(),
  icon: z.string(),
  total: z.number(),
  statuses: z.array(statusCountSchema),
});

export const dashboardSchema = z.object({
  // Null when the caller cannot manage workspace setup; all other panels are
  // still narrowed independently by record permission.
  onboarding: onboardingSchema.nullable(),
  breakdowns: z.array(objectBreakdownSchema),
  // Installations per calendar month, oldest first, as `YYYY-MM`. Months with
  // no work are present and zero: a gap in a trend has to look like a gap.
  installsByMonth: z.array(z.object({ month: z.string(), count: z.number() })),
  topCustomers: z.array(
    z.object({ id: z.string(), name: z.string(), assetCount: z.number() }),
  ),
  recentActivity: z.array(
    z.object({
      id: z.string(),
      objectName: z.string(),
      objectLabel: z.string(),
      recordId: z.string(),
      // Null once the record is gone: there is nothing left to name or open.
      recordLabel: z.string().nullable(),
      action: z.enum(['created', 'updated', 'deleted']),
      at: z.string(),
      actorName: z.string().nullable(),
    }),
  ),
});

export type StatusCount = z.infer<typeof statusCountSchema>;
export type ObjectBreakdown = z.infer<typeof objectBreakdownSchema>;
export type Dashboard = z.infer<typeof dashboardSchema>;
