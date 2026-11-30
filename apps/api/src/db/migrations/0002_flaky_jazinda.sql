CREATE TABLE "job_form" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"workspace_id" uuid NOT NULL,
	"record_number" text NOT NULL,
	"external_ref" text,
	"type" text DEFAULT 'tracking' NOT NULL,
	"status" text DEFAULT 'prepared' NOT NULL,
	"task_type" text DEFAULT 'new_installation' NOT NULL,
	"job_date" timestamp with time zone,
	"start_time" text,
	"technician" text,
	"customer_id" uuid,
	"vehicle_no" text,
	"make_model" text,
	"colour" text,
	"transmission" text DEFAULT 'na' NOT NULL,
	"old_asset_id" uuid,
	"new_asset_id" uuid,
	"asset_note" text,
	"checklists" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"details" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"authorization_name" text,
	"authorization_signature" jsonb,
	"client_name" text,
	"client_signature" jsonb,
	"completed_at" timestamp with time zone,
	"notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" uuid,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_by" uuid,
	"deleted_at" timestamp with time zone,
	"deleted_by" uuid,
	CONSTRAINT "job_form_workspaceId_recordNumber_unique" UNIQUE("workspace_id","record_number")
);
--> statement-breakpoint
CREATE TABLE "sim_card" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"workspace_id" uuid NOT NULL,
	"record_number" text NOT NULL,
	"external_ref" text,
	"serial_number" text NOT NULL,
	"imei" text,
	"msisdn" text,
	"provider" text DEFAULT 'digicel' NOT NULL,
	"plan_name" text,
	"price" jsonb,
	"status" text DEFAULT 'blank' NOT NULL,
	"received_at" timestamp with time zone,
	"activated_at" timestamp with time zone,
	"deactivated_at" timestamp with time zone,
	"asset_id" uuid,
	"notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" uuid,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_by" uuid,
	"deleted_at" timestamp with time zone,
	"deleted_by" uuid,
	CONSTRAINT "sim_card_workspaceId_recordNumber_unique" UNIQUE("workspace_id","record_number"),
	CONSTRAINT "sim_card_workspaceId_serialNumber_unique" UNIQUE("workspace_id","serial_number")
);
--> statement-breakpoint
ALTER TABLE "job_form" ADD CONSTRAINT "job_form_customer_id_customer_id_fk" FOREIGN KEY ("customer_id") REFERENCES "public"."customer"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "job_form" ADD CONSTRAINT "job_form_old_asset_id_asset_id_fk" FOREIGN KEY ("old_asset_id") REFERENCES "public"."asset"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "job_form" ADD CONSTRAINT "job_form_new_asset_id_asset_id_fk" FOREIGN KEY ("new_asset_id") REFERENCES "public"."asset"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sim_card" ADD CONSTRAINT "sim_card_asset_id_asset_id_fk" FOREIGN KEY ("asset_id") REFERENCES "public"."asset"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "job_form_workspace_id_status_job_date_index" ON "job_form" USING btree ("workspace_id","status","job_date");--> statement-breakpoint
CREATE INDEX "job_form_workspace_id_customer_id_index" ON "job_form" USING btree ("workspace_id","customer_id");--> statement-breakpoint
CREATE INDEX "job_form_workspace_id_type_index" ON "job_form" USING btree ("workspace_id","type");--> statement-breakpoint
CREATE INDEX "sim_card_workspace_id_status_index" ON "sim_card" USING btree ("workspace_id","status");--> statement-breakpoint
CREATE INDEX "sim_card_workspace_id_imei_index" ON "sim_card" USING btree ("workspace_id","imei");--> statement-breakpoint
CREATE INDEX "sim_card_workspace_id_asset_id_index" ON "sim_card" USING btree ("workspace_id","asset_id");