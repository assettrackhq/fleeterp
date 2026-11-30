CREATE TABLE "sim_card_activation" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"workspace_id" uuid NOT NULL,
	"record_number" text NOT NULL,
	"external_ref" text,
	"name" text NOT NULL,
	"description" text,
	"provider_id" uuid,
	"sim_type_id" uuid,
	"price" jsonb,
	"batch_qty" integer DEFAULT 0 NOT NULL,
	"total" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" uuid,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_by" uuid,
	"deleted_at" timestamp with time zone,
	"deleted_by" uuid,
	"status" text DEFAULT 'request' NOT NULL,
	"request_date" timestamp with time zone,
	"activation_date" timestamp with time zone,
	"emailed_at" timestamp with time zone,
	CONSTRAINT "sim_card_activation_workspaceId_recordNumber_unique" UNIQUE("workspace_id","record_number")
);
--> statement-breakpoint
CREATE TABLE "sim_card_deactivation" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"workspace_id" uuid NOT NULL,
	"record_number" text NOT NULL,
	"external_ref" text,
	"name" text NOT NULL,
	"description" text,
	"provider_id" uuid,
	"sim_type_id" uuid,
	"price" jsonb,
	"batch_qty" integer DEFAULT 0 NOT NULL,
	"total" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" uuid,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_by" uuid,
	"deleted_at" timestamp with time zone,
	"deleted_by" uuid,
	"status" text DEFAULT 'request' NOT NULL,
	"request_date" timestamp with time zone,
	"deactivation_date" timestamp with time zone,
	"emailed_at" timestamp with time zone,
	CONSTRAINT "sim_card_deactivation_workspaceId_recordNumber_unique" UNIQUE("workspace_id","record_number")
);
--> statement-breakpoint
CREATE TABLE "sim_card_receive" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"workspace_id" uuid NOT NULL,
	"record_number" text NOT NULL,
	"external_ref" text,
	"name" text NOT NULL,
	"description" text,
	"provider_id" uuid,
	"sim_type_id" uuid,
	"price" jsonb,
	"batch_qty" integer DEFAULT 0 NOT NULL,
	"total" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" uuid,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_by" uuid,
	"deleted_at" timestamp with time zone,
	"deleted_by" uuid,
	"status" text DEFAULT 'unposted' NOT NULL,
	"receive_date" timestamp with time zone,
	"prefix" text,
	"batch_start_number" text,
	"batch_end_number" text,
	"iccid_prefix" text DEFAULT '89675031' NOT NULL,
	"posted_at" timestamp with time zone,
	CONSTRAINT "sim_card_receive_workspaceId_recordNumber_unique" UNIQUE("workspace_id","record_number")
);
--> statement-breakpoint
ALTER TABLE "sim_card" ADD COLUMN "sim_card_receive_id" uuid;--> statement-breakpoint
ALTER TABLE "sim_card" ADD COLUMN "sim_card_activation_id" uuid;--> statement-breakpoint
ALTER TABLE "sim_card" ADD COLUMN "sim_card_deactivation_id" uuid;--> statement-breakpoint
ALTER TABLE "sim_card_activation" ADD CONSTRAINT "sim_card_activation_provider_id_sim_card_provider_id_fk" FOREIGN KEY ("provider_id") REFERENCES "public"."sim_card_provider"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sim_card_activation" ADD CONSTRAINT "sim_card_activation_sim_type_id_sim_card_type_id_fk" FOREIGN KEY ("sim_type_id") REFERENCES "public"."sim_card_type"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sim_card_deactivation" ADD CONSTRAINT "sim_card_deactivation_provider_id_sim_card_provider_id_fk" FOREIGN KEY ("provider_id") REFERENCES "public"."sim_card_provider"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sim_card_deactivation" ADD CONSTRAINT "sim_card_deactivation_sim_type_id_sim_card_type_id_fk" FOREIGN KEY ("sim_type_id") REFERENCES "public"."sim_card_type"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sim_card_receive" ADD CONSTRAINT "sim_card_receive_provider_id_sim_card_provider_id_fk" FOREIGN KEY ("provider_id") REFERENCES "public"."sim_card_provider"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sim_card_receive" ADD CONSTRAINT "sim_card_receive_sim_type_id_sim_card_type_id_fk" FOREIGN KEY ("sim_type_id") REFERENCES "public"."sim_card_type"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "sim_card_activation_workspace_id_status_index" ON "sim_card_activation" USING btree ("workspace_id","status");--> statement-breakpoint
CREATE INDEX "sim_card_deactivation_workspace_id_status_index" ON "sim_card_deactivation" USING btree ("workspace_id","status");--> statement-breakpoint
CREATE INDEX "sim_card_receive_workspace_id_status_index" ON "sim_card_receive" USING btree ("workspace_id","status");--> statement-breakpoint
ALTER TABLE "sim_card" ADD CONSTRAINT "sim_card_sim_card_receive_id_sim_card_receive_id_fk" FOREIGN KEY ("sim_card_receive_id") REFERENCES "public"."sim_card_receive"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sim_card" ADD CONSTRAINT "sim_card_sim_card_activation_id_sim_card_activation_id_fk" FOREIGN KEY ("sim_card_activation_id") REFERENCES "public"."sim_card_activation"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sim_card" ADD CONSTRAINT "sim_card_sim_card_deactivation_id_sim_card_deactivation_id_fk" FOREIGN KEY ("sim_card_deactivation_id") REFERENCES "public"."sim_card_deactivation"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "sim_card_workspace_id_sim_card_activation_id_index" ON "sim_card" USING btree ("workspace_id","sim_card_activation_id");--> statement-breakpoint
CREATE INDEX "sim_card_workspace_id_sim_card_deactivation_id_index" ON "sim_card" USING btree ("workspace_id","sim_card_deactivation_id");