CREATE TABLE "customer_division" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"workspace_id" uuid NOT NULL,
	"record_number" text NOT NULL,
	"customer_id" uuid NOT NULL,
	"name" text NOT NULL,
	"notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" uuid,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_by" uuid,
	"deleted_at" timestamp with time zone,
	"deleted_by" uuid,
	CONSTRAINT "customer_division_workspaceId_recordNumber_unique" UNIQUE("workspace_id","record_number")
);
--> statement-breakpoint
CREATE TABLE "asset_location" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"workspace_id" uuid NOT NULL,
	"record_number" text NOT NULL,
	"name" text NOT NULL,
	"notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" uuid,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_by" uuid,
	"deleted_at" timestamp with time zone,
	"deleted_by" uuid,
	CONSTRAINT "asset_location_workspaceId_recordNumber_unique" UNIQUE("workspace_id","record_number"),
	CONSTRAINT "asset_location_workspaceId_name_unique" UNIQUE("workspace_id","name")
);
--> statement-breakpoint
CREATE TABLE "asset_name" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"workspace_id" uuid NOT NULL,
	"record_number" text NOT NULL,
	"name" text NOT NULL,
	"notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" uuid,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_by" uuid,
	"deleted_at" timestamp with time zone,
	"deleted_by" uuid,
	CONSTRAINT "asset_name_workspaceId_recordNumber_unique" UNIQUE("workspace_id","record_number"),
	CONSTRAINT "asset_name_workspaceId_name_unique" UNIQUE("workspace_id","name")
);
--> statement-breakpoint
CREATE TABLE "sim_card_provider" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"workspace_id" uuid NOT NULL,
	"record_number" text NOT NULL,
	"name" text NOT NULL,
	"contact_name" text,
	"contact_no" text,
	"contact_email" text,
	"activation_email" text,
	"activation_cc_emails" jsonb,
	"deactivation_email" text,
	"deactivation_cc_emails" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" uuid,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_by" uuid,
	"deleted_at" timestamp with time zone,
	"deleted_by" uuid,
	CONSTRAINT "sim_card_provider_workspaceId_recordNumber_unique" UNIQUE("workspace_id","record_number"),
	CONSTRAINT "sim_card_provider_workspaceId_name_unique" UNIQUE("workspace_id","name")
);
--> statement-breakpoint
CREATE TABLE "sim_card_type" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"workspace_id" uuid NOT NULL,
	"record_number" text NOT NULL,
	"name" text NOT NULL,
	"provider_id" uuid NOT NULL,
	"price" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" uuid,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_by" uuid,
	"deleted_at" timestamp with time zone,
	"deleted_by" uuid,
	CONSTRAINT "sim_card_type_workspaceId_recordNumber_unique" UNIQUE("workspace_id","record_number")
);
--> statement-breakpoint
ALTER TABLE "asset" ADD COLUMN "asset_name_id" uuid;--> statement-breakpoint
ALTER TABLE "asset" ADD COLUMN "asset_location_id" uuid;--> statement-breakpoint
ALTER TABLE "asset" ADD COLUMN "customer_division_id" uuid;--> statement-breakpoint
ALTER TABLE "asset" ADD COLUMN "sim_provider_id" uuid;--> statement-breakpoint
ALTER TABLE "object_metadata" ADD COLUMN "menu_group" text DEFAULT 'records' NOT NULL;--> statement-breakpoint
ALTER TABLE "sim_card" ADD COLUMN "provider_id" uuid;--> statement-breakpoint
ALTER TABLE "sim_card" ADD COLUMN "sim_type_id" uuid;--> statement-breakpoint
ALTER TABLE "customer_division" ADD CONSTRAINT "customer_division_customer_id_customer_id_fk" FOREIGN KEY ("customer_id") REFERENCES "public"."customer"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sim_card_type" ADD CONSTRAINT "sim_card_type_provider_id_sim_card_provider_id_fk" FOREIGN KEY ("provider_id") REFERENCES "public"."sim_card_provider"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "customer_division_workspace_id_customer_id_index" ON "customer_division" USING btree ("workspace_id","customer_id");--> statement-breakpoint
CREATE INDEX "sim_card_type_workspace_id_provider_id_index" ON "sim_card_type" USING btree ("workspace_id","provider_id");--> statement-breakpoint
ALTER TABLE "asset" ADD CONSTRAINT "asset_asset_name_id_asset_name_id_fk" FOREIGN KEY ("asset_name_id") REFERENCES "public"."asset_name"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "asset" ADD CONSTRAINT "asset_asset_location_id_asset_location_id_fk" FOREIGN KEY ("asset_location_id") REFERENCES "public"."asset_location"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "asset" ADD CONSTRAINT "asset_customer_division_id_customer_division_id_fk" FOREIGN KEY ("customer_division_id") REFERENCES "public"."customer_division"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "asset" ADD CONSTRAINT "asset_sim_provider_id_sim_card_provider_id_fk" FOREIGN KEY ("sim_provider_id") REFERENCES "public"."sim_card_provider"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sim_card" ADD CONSTRAINT "sim_card_provider_id_sim_card_provider_id_fk" FOREIGN KEY ("provider_id") REFERENCES "public"."sim_card_provider"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sim_card" ADD CONSTRAINT "sim_card_sim_type_id_sim_card_type_id_fk" FOREIGN KEY ("sim_type_id") REFERENCES "public"."sim_card_type"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "asset_workspace_id_asset_name_id_index" ON "asset" USING btree ("workspace_id","asset_name_id");