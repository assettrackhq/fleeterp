-- Added nullable, filled from the next run date, then required: a plan that
-- already exists bills on the day it is next due. A DATE is stored as midnight
-- UTC, so the day is read in UTC.
ALTER TABLE "subscription" ADD COLUMN "billing_day" integer;--> statement-breakpoint
UPDATE "subscription" SET "billing_day" = extract(day FROM "next_run_at" AT TIME ZONE 'UTC');--> statement-breakpoint
ALTER TABLE "subscription" ALTER COLUMN "billing_day" SET NOT NULL;
