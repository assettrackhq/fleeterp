ALTER TABLE "asset" ALTER COLUMN "asset_type_id" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "job_form" ALTER COLUMN "task_type_id" SET NOT NULL;--> statement-breakpoint
CREATE INDEX "asset_workspace_id_asset_type_id_index" ON "asset" USING btree ("workspace_id","asset_type_id") WHERE deleted_at is null;--> statement-breakpoint
CREATE INDEX "job_form_workspace_id_task_type_id_index" ON "job_form" USING btree ("workspace_id","task_type_id") WHERE deleted_at is null;--> statement-breakpoint
ALTER TABLE "asset" DROP COLUMN "asset_type";--> statement-breakpoint
ALTER TABLE "contract_line" DROP COLUMN "asset_type";--> statement-breakpoint
ALTER TABLE "contract_line" DROP COLUMN "price_level";--> statement-breakpoint
ALTER TABLE "customer" DROP COLUMN "price_level";--> statement-breakpoint
ALTER TABLE "invoice_line" DROP COLUMN "asset_type";--> statement-breakpoint
ALTER TABLE "invoice_line" DROP COLUMN "price_level";--> statement-breakpoint
ALTER TABLE "job_form" DROP COLUMN "task_type";--> statement-breakpoint
ALTER TABLE "product" DROP COLUMN "prices";--> statement-breakpoint
ALTER TABLE "quotation_line" DROP COLUMN "asset_type";--> statement-breakpoint
ALTER TABLE "quotation_line" DROP COLUMN "price_level";--> statement-breakpoint
ALTER TABLE "subscription_line" DROP COLUMN "asset_type";--> statement-breakpoint
ALTER TABLE "subscription_line" DROP COLUMN "price_level";