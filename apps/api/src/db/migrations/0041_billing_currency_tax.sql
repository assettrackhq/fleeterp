ALTER TABLE "workspace_profile" ALTER COLUMN "currency_code" DROP DEFAULT;--> statement-breakpoint
ALTER TABLE "workspace_profile" ALTER COLUMN "locale" DROP DEFAULT;--> statement-breakpoint
ALTER TABLE "workspace_profile" ALTER COLUMN "time_zone" DROP DEFAULT;--> statement-breakpoint
ALTER TABLE "workspace_profile" ADD COLUMN "tax_name" text;--> statement-breakpoint
ALTER TABLE "workspace_profile" ADD COLUMN "tax_rate_bps" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "workspace_profile" ADD COLUMN "is_tax_inclusive" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "workspace_profile" ADD COLUMN "bank_iban" text;--> statement-breakpoint
ALTER TABLE "workspace_profile" ADD COLUMN "bank_swift" text;--> statement-breakpoint
ALTER TABLE "credit_note" ADD COLUMN "currency_code" text;--> statement-breakpoint
ALTER TABLE "credit_note" ADD COLUMN "tax_name" text;--> statement-breakpoint
ALTER TABLE "credit_note" ADD COLUMN "tax_rate_bps" integer;--> statement-breakpoint
ALTER TABLE "credit_note" ADD COLUMN "is_tax_inclusive" boolean;--> statement-breakpoint
ALTER TABLE "invoice" ADD COLUMN "currency_code" text;--> statement-breakpoint
ALTER TABLE "invoice" ADD COLUMN "tax_name" text;--> statement-breakpoint
ALTER TABLE "invoice" ADD COLUMN "tax_rate_bps" integer;--> statement-breakpoint
ALTER TABLE "invoice" ADD COLUMN "is_tax_inclusive" boolean;--> statement-breakpoint
ALTER TABLE "quotation" ADD COLUMN "currency_code" text;--> statement-breakpoint
ALTER TABLE "quotation" ADD COLUMN "tax_name" text;--> statement-breakpoint
ALTER TABLE "quotation" ADD COLUMN "tax_rate_bps" integer;--> statement-breakpoint
ALTER TABLE "quotation" ADD COLUMN "is_tax_inclusive" boolean;--> statement-breakpoint
ALTER TABLE "subscription" ADD COLUMN "currency_code" text;--> statement-breakpoint
ALTER TABLE "subscription" ADD COLUMN "tax_name" text;--> statement-breakpoint
ALTER TABLE "subscription" ADD COLUMN "tax_rate_bps" integer;--> statement-breakpoint
ALTER TABLE "subscription" ADD COLUMN "is_tax_inclusive" boolean;--> statement-breakpoint
-- Existing rows were priced under the PNG kina and 10% GST the old code
-- hardcoded; keep that history attached to every existing profile.
UPDATE "workspace_profile" SET "tax_name" = 'GST', "tax_rate_bps" = 1000, "is_tax_inclusive" = false WHERE "tax_name" IS NULL;--> statement-breakpoint
ALTER TABLE "workspace_profile" ALTER COLUMN "tax_name" SET NOT NULL;--> statement-breakpoint
-- Every existing document keeps the money it was made with: its profile's
-- currency and tax, or the old PNG defaults when the workspace had no profile
-- row yet.
UPDATE "invoice" SET
  "currency_code" = coalesce((SELECT "currency_code" FROM "workspace_profile" WHERE "workspace_profile"."workspace_id" = "invoice"."workspace_id" LIMIT 1), 'PGK'),
  "tax_name" = coalesce((SELECT "tax_name" FROM "workspace_profile" WHERE "workspace_profile"."workspace_id" = "invoice"."workspace_id" LIMIT 1), 'GST'),
  "tax_rate_bps" = coalesce((SELECT "tax_rate_bps" FROM "workspace_profile" WHERE "workspace_profile"."workspace_id" = "invoice"."workspace_id" LIMIT 1), 1000),
  "is_tax_inclusive" = coalesce((SELECT "is_tax_inclusive" FROM "workspace_profile" WHERE "workspace_profile"."workspace_id" = "invoice"."workspace_id" LIMIT 1), false);--> statement-breakpoint
UPDATE "quotation" SET
  "currency_code" = coalesce((SELECT "currency_code" FROM "workspace_profile" WHERE "workspace_profile"."workspace_id" = "quotation"."workspace_id" LIMIT 1), 'PGK'),
  "tax_name" = coalesce((SELECT "tax_name" FROM "workspace_profile" WHERE "workspace_profile"."workspace_id" = "quotation"."workspace_id" LIMIT 1), 'GST'),
  "tax_rate_bps" = coalesce((SELECT "tax_rate_bps" FROM "workspace_profile" WHERE "workspace_profile"."workspace_id" = "quotation"."workspace_id" LIMIT 1), 1000),
  "is_tax_inclusive" = coalesce((SELECT "is_tax_inclusive" FROM "workspace_profile" WHERE "workspace_profile"."workspace_id" = "quotation"."workspace_id" LIMIT 1), false);--> statement-breakpoint
UPDATE "credit_note" SET
  "currency_code" = coalesce((SELECT "currency_code" FROM "workspace_profile" WHERE "workspace_profile"."workspace_id" = "credit_note"."workspace_id" LIMIT 1), 'PGK'),
  "tax_name" = coalesce((SELECT "tax_name" FROM "workspace_profile" WHERE "workspace_profile"."workspace_id" = "credit_note"."workspace_id" LIMIT 1), 'GST'),
  "tax_rate_bps" = coalesce((SELECT "tax_rate_bps" FROM "workspace_profile" WHERE "workspace_profile"."workspace_id" = "credit_note"."workspace_id" LIMIT 1), 1000),
  "is_tax_inclusive" = coalesce((SELECT "is_tax_inclusive" FROM "workspace_profile" WHERE "workspace_profile"."workspace_id" = "credit_note"."workspace_id" LIMIT 1), false);--> statement-breakpoint
UPDATE "subscription" SET
  "currency_code" = coalesce((SELECT "currency_code" FROM "workspace_profile" WHERE "workspace_profile"."workspace_id" = "subscription"."workspace_id" LIMIT 1), 'PGK'),
  "tax_name" = coalesce((SELECT "tax_name" FROM "workspace_profile" WHERE "workspace_profile"."workspace_id" = "subscription"."workspace_id" LIMIT 1), 'GST'),
  "tax_rate_bps" = coalesce((SELECT "tax_rate_bps" FROM "workspace_profile" WHERE "workspace_profile"."workspace_id" = "subscription"."workspace_id" LIMIT 1), 1000),
  "is_tax_inclusive" = coalesce((SELECT "is_tax_inclusive" FROM "workspace_profile" WHERE "workspace_profile"."workspace_id" = "subscription"."workspace_id" LIMIT 1), false);--> statement-breakpoint
ALTER TABLE "credit_note" ALTER COLUMN "currency_code" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "credit_note" ALTER COLUMN "tax_name" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "credit_note" ALTER COLUMN "tax_rate_bps" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "credit_note" ALTER COLUMN "is_tax_inclusive" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "invoice" ALTER COLUMN "currency_code" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "invoice" ALTER COLUMN "tax_name" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "invoice" ALTER COLUMN "tax_rate_bps" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "invoice" ALTER COLUMN "is_tax_inclusive" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "quotation" ALTER COLUMN "currency_code" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "quotation" ALTER COLUMN "tax_name" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "quotation" ALTER COLUMN "tax_rate_bps" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "quotation" ALTER COLUMN "is_tax_inclusive" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "subscription" ALTER COLUMN "currency_code" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "subscription" ALTER COLUMN "tax_name" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "subscription" ALTER COLUMN "tax_rate_bps" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "subscription" ALTER COLUMN "is_tax_inclusive" SET NOT NULL;
