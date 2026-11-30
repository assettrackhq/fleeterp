ALTER TABLE "asset" ALTER COLUMN "status" SET DEFAULT 'active';--> statement-breakpoint
ALTER TABLE "customer" ALTER COLUMN "status" SET DEFAULT 'potential';--> statement-breakpoint
ALTER TABLE "asset" ADD COLUMN "asset_type" text DEFAULT 'standard_tracker' NOT NULL;--> statement-breakpoint
ALTER TABLE "asset" ADD COLUMN "vehicle_ref_name" text;--> statement-breakpoint
ALTER TABLE "asset" ADD COLUMN "asset_location" text;--> statement-breakpoint
ALTER TABLE "asset" ADD COLUMN "sub_company" text;--> statement-breakpoint
ALTER TABLE "asset" ADD COLUMN "sim_card_imei" text;--> statement-breakpoint
ALTER TABLE "asset" ADD COLUMN "mobile_no" text;--> statement-breakpoint
ALTER TABLE "asset" ADD COLUMN "sim_provider" text DEFAULT 'none' NOT NULL;--> statement-breakpoint
ALTER TABLE "asset" ADD COLUMN "last_service_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "asset" ADD COLUMN "notes" text;--> statement-breakpoint
ALTER TABLE "customer" ADD COLUMN "first_name" text;--> statement-breakpoint
ALTER TABLE "customer" ADD COLUMN "last_name" text;--> statement-breakpoint
ALTER TABLE "customer" ADD COLUMN "address" text;--> statement-breakpoint
ALTER TABLE "customer" ADD COLUMN "address2" text;--> statement-breakpoint
ALTER TABLE "customer" ADD COLUMN "city" text;--> statement-breakpoint
ALTER TABLE "customer" ADD COLUMN "state" text;--> statement-breakpoint
ALTER TABLE "customer" ADD COLUMN "zip" text;--> statement-breakpoint
ALTER TABLE "customer" ADD COLUMN "referred_by" text DEFAULT 'none' NOT NULL;--> statement-breakpoint
ALTER TABLE "customer" ADD COLUMN "price_level" text DEFAULT 'retail' NOT NULL;--> statement-breakpoint
ALTER TABLE "customer" ADD COLUMN "payment_term" integer DEFAULT 26 NOT NULL;--> statement-breakpoint
ALTER TABLE "customer" ADD COLUMN "gst" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "customer_contact" ADD COLUMN "record_number" text NOT NULL;--> statement-breakpoint
ALTER TABLE "customer_contact" ADD COLUMN "extension" text;--> statement-breakpoint
ALTER TABLE "job_form" ADD COLUMN "vehicle_year" text;--> statement-breakpoint
ALTER TABLE "job_form" ADD COLUMN "other_task" text;--> statement-breakpoint
ALTER TABLE "job_form" ADD COLUMN "install_end_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "job_form" ADD COLUMN "tracker_ml" text;--> statement-breakpoint
ALTER TABLE "job_form" ADD COLUMN "sticker_supplied" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "job_form" ADD COLUMN "commissioned_by" text;--> statement-breakpoint
ALTER TABLE "sim_card" ADD COLUMN "sim_type" text;--> statement-breakpoint
CREATE INDEX "asset_workspace_id_sim_card_imei_index" ON "asset" USING btree ("workspace_id","sim_card_imei");--> statement-breakpoint
CREATE INDEX "customer_workspace_id_reseller_id_index" ON "customer" USING btree ("workspace_id","reseller_id");--> statement-breakpoint
ALTER TABLE "customer_contact" ADD CONSTRAINT "customer_contact_workspaceId_recordNumber_unique" UNIQUE("workspace_id","record_number");