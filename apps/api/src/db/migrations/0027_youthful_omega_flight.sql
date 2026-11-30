ALTER TABLE "contract" ADD COLUMN "billing_period_from" text;--> statement-breakpoint
ALTER TABLE "contract" ADD COLUMN "billing_period_to" text;--> statement-breakpoint
ALTER TABLE "invoice" ADD COLUMN "billing_period_from" text;--> statement-breakpoint
ALTER TABLE "invoice" ADD COLUMN "billing_period_to" text;--> statement-breakpoint
ALTER TABLE "quotation" ADD COLUMN "billing_period_from" text;--> statement-breakpoint
ALTER TABLE "quotation" ADD COLUMN "billing_period_to" text;--> statement-breakpoint
ALTER TABLE "subscription" ADD COLUMN "billing_period_from" text;--> statement-breakpoint
ALTER TABLE "subscription" ADD COLUMN "billing_period_to" text;--> statement-breakpoint
-- A subscription's period is the months its next run bills, from the month of
-- next_run_at for as many months as the interval spans (modules/sales/billingPeriod.ts).
UPDATE "subscription" SET
  "billing_period_from" = to_char("next_run_at" AT TIME ZONE 'UTC', 'YYYY-MM'),
  "billing_period_to" = to_char(
    date_trunc('month', "next_run_at" AT TIME ZONE 'UTC') + make_interval(months => (
      CASE "interval"
        WHEN 'bimonthly' THEN 2
        WHEN 'quarterly' THEN 3
        WHEN 'semiannually' THEN 6
        WHEN 'annually' THEN 12
        ELSE 1
      END
    ) - 1),
    'YYYY-MM'
  );
