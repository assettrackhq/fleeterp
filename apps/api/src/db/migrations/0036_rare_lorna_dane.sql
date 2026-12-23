CREATE TABLE "job_form_device" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"workspace_id" uuid NOT NULL,
	"record_number" text NOT NULL,
	"job_form_id" uuid NOT NULL,
	"device_action" text NOT NULL,
	"old_asset_id" uuid,
	"new_asset_id" uuid,
	"vehicle_position" text,
	"sim_card_id" uuid,
	"created_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
	"created_by" uuid,
	"updated_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
	"updated_by" uuid,
	"deleted_at" timestamp (3) with time zone,
	"deleted_by" uuid,
	CONSTRAINT "job_form_device_workspaceId_recordNumber_unique" UNIQUE("workspace_id","record_number")
);
--> statement-breakpoint
ALTER TABLE "asset" ADD COLUMN "vehicle_position" text;--> statement-breakpoint
ALTER TABLE "job_form_device" ADD CONSTRAINT "job_form_device_job_form_id_job_form_id_fk" FOREIGN KEY ("job_form_id") REFERENCES "public"."job_form"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "job_form_device" ADD CONSTRAINT "job_form_device_old_asset_id_asset_id_fk" FOREIGN KEY ("old_asset_id") REFERENCES "public"."asset"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "job_form_device" ADD CONSTRAINT "job_form_device_new_asset_id_asset_id_fk" FOREIGN KEY ("new_asset_id") REFERENCES "public"."asset"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "job_form_device" ADD CONSTRAINT "job_form_device_sim_card_id_sim_card_id_fk" FOREIGN KEY ("sim_card_id") REFERENCES "public"."sim_card"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "job_form_device_workspace_id_created_at_id_index" ON "job_form_device" USING btree ("workspace_id","created_at","id") WHERE deleted_at is null;--> statement-breakpoint
CREATE INDEX "job_form_device_workspace_id_job_form_id_index" ON "job_form_device" USING btree ("workspace_id","job_form_id") WHERE deleted_at is null;--> statement-breakpoint
CREATE INDEX "job_form_device_workspace_id_sim_card_id_index" ON "job_form_device" USING btree ("workspace_id","sim_card_id") WHERE deleted_at is null;--> statement-breakpoint
CREATE UNIQUE INDEX "job_form_device_workspace_id_job_form_id_sim_card_id_index" ON "job_form_device" USING btree ("workspace_id","job_form_id","sim_card_id") WHERE "job_form_device"."sim_card_id" is not null and deleted_at is null;--> statement-breakpoint
CREATE UNIQUE INDEX "job_form_device_workspace_id_job_form_id_new_asset_id_index" ON "job_form_device" USING btree ("workspace_id","job_form_id","new_asset_id") WHERE "job_form_device"."new_asset_id" is not null and deleted_at is null;--> statement-breakpoint
CREATE UNIQUE INDEX "job_form_device_workspace_id_job_form_id_old_asset_id_index" ON "job_form_device" USING btree ("workspace_id","job_form_id","old_asset_id") WHERE "job_form_device"."old_asset_id" is not null and deleted_at is null;